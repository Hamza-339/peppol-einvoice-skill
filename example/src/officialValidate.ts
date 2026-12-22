import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import type { Finding, OfficialValidate, OfficialValidationResult } from "./report";

/**
 * Wires `validate`'s injected official-validation step (ADR-0003) to a locally
 * self-hosted `phelger/phorm` container: invoice data never leaves the
 * machine, and the image is started and torn down per document. Not used by
 * `validate` by default — a caller opts in by passing
 * `createDockerOfficialValidate()` as `deps.officialValidate` — so the
 * Docker-free Local Check tests stay deterministic even on machines that
 * happen to have Docker installed.
 *
 * See `docs/phorm-integration.md` for the verified API contract (auth,
 * endpoints, VESIDs, response shape) this file implements against.
 */

const DOCKER_IMAGE = "phelger/phorm";
const READY_TIMEOUT_MS = 120_000;
const READY_POLL_INTERVAL_MS = 1_000;

const execFileAsync = promisify(execFile);

/** The Peppol BIS Billing 3.0 VESID phorm validates against, keyed by UBL document root. */
const VESID_BY_ROOT: Record<string, string> = {
  Invoice: "eu.peppol.bis3:invoice:latest-active",
  CreditNote: "eu.peppol.bis3:creditnote:latest-active",
};

function detectVesid(xml: string): string | undefined {
  const match = /<(?:\w+:)?(Invoice|CreditNote)\b/.exec(xml);
  return match !== null ? VESID_BY_ROOT[match[1]!] : undefined;
}

/** Whether a local Docker daemon is reachable — the prerequisite for official validation (ADR-0003). */
export async function isDockerAvailable(): Promise<boolean> {
  try {
    await execFileAsync("docker", ["info"]);
    return true;
  } catch {
    return false;
  }
}

interface PhormResultItem {
  errorLevel?: "SUCCESS" | "WARN" | "ERROR";
  errorID?: string;
  errorText?: string;
}

interface PhormResultLayer {
  items?: PhormResultItem[];
}

interface PhormValidateResponse {
  results?: PhormResultLayer[];
}

/** A result for when the official engine did not actually run (Docker absent, unsupported doc type, any failure). */
const NOT_RUN: OfficialValidationResult = { ran: false, findings: [] };

/**
 * Every ERROR-level item across all validation layers becomes a Finding;
 * WARN/SUCCESS do not. A rare XSD-layer structural error carries no
 * Schematron Rule ID at all (phorm reports `errorID: null`) — `PHORM-XSD-ERROR`
 * labels that absence; it is not a real Rule ID, it is not invented in place
 * of one (ADR-0005 only applies where a real Rule ID exists), and its shape
 * stays visibly distinct from both `LOCAL-*` and `BR-*`/`PEPPOL-EN16931-R*`.
 */
function findingsFromPhormResponse(body: PhormValidateResponse): Finding[] {
  const findings: Finding[] = [];
  for (const layer of body.results ?? []) {
    for (const item of layer.items ?? []) {
      if (item.errorLevel !== "ERROR") continue;
      findings.push({
        id: item.errorID ?? "PHORM-XSD-ERROR",
        status: "fail",
        message: item.errorText ?? "The official validator reported an error with no message.",
      });
    }
  }
  return findings;
}

async function waitUntilReady(baseUrl: string, deadline: number): Promise<void> {
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/ready`);
      if (response.ok) {
        const body = (await response.json()) as { ready?: boolean };
        if (body.ready === true) return;
      }
    } catch {
      // Not up yet; keep polling until the deadline.
    }
    await new Promise((resolve) => setTimeout(resolve, READY_POLL_INTERVAL_MS));
  }
  throw new Error("Timed out waiting for the phorm container to become ready.");
}

/** Starts a disposable phorm container on a random host port, secured with a per-run token. */
async function startContainer(token: string): Promise<{ baseUrl: string; containerId: string }> {
  const { stdout } = await execFileAsync("docker", [
    "run",
    "-d",
    "--rm",
    "-p",
    "0:8080",
    "-e",
    `PHORM_API_REQUIREDTOKEN=${token}`,
    DOCKER_IMAGE,
  ]);
  const containerId = stdout.trim();

  const { stdout: portOutput } = await execFileAsync("docker", ["port", containerId, "8080"]);
  const portMatch = /:(\d+)\s*$/m.exec(portOutput.trim());
  if (portMatch === null) {
    throw new Error(`Could not determine the host port phorm was published on: ${portOutput}`);
  }
  const baseUrl = `http://127.0.0.1:${portMatch[1]}`;

  await waitUntilReady(baseUrl, Date.now() + READY_TIMEOUT_MS);

  return { baseUrl, containerId };
}

/** Best-effort cleanup: `--rm` removes the container once it stops, so a failure here is not fatal. */
async function stopContainer(containerId: string): Promise<void> {
  try {
    await execFileAsync("docker", ["stop", containerId]);
  } catch {
    // Nothing more we can do; leaving an orphaned container is the worst case.
  }
}

/**
 * Builds an `OfficialValidate` implementation backed by the real `phelger/phorm`
 * Docker image. Any failure in the Docker flow (daemon unreachable, image pull
 * fails, container never becomes ready, network error) degrades to
 * `{ ran: false, findings: [] }` instead of throwing, mirroring the skill's own
 * Docker-free fallback (ADR-0003) rather than crashing the caller's `validate()`.
 */
export function createDockerOfficialValidate(): OfficialValidate {
  return async function dockerOfficialValidate(xml: string): Promise<OfficialValidationResult> {
    const vesid = detectVesid(xml);
    if (vesid === undefined || !(await isDockerAvailable())) {
      return NOT_RUN;
    }

    const token = randomBytes(16).toString("hex");
    let containerId: string | undefined;
    try {
      const container = await startContainer(token);
      containerId = container.containerId;

      const response = await fetch(`${container.baseUrl}/api/validate/${vesid}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/xml",
          Accept: "application/json",
          "X-Token": token,
        },
        body: xml,
      });

      // phorm replies 400 (not 200) when the document is invalid, with the same
      // JSON body shape — both are a completed run, not a failure to run.
      if (response.status !== 200 && response.status !== 400) {
        return NOT_RUN;
      }

      const body = (await response.json()) as PhormValidateResponse;
      return { ran: true, findings: findingsFromPhormResponse(body) };
    } catch {
      return NOT_RUN;
    } finally {
      if (containerId !== undefined) {
        await stopContainer(containerId);
      }
    }
  };
}
