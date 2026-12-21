/**
 * The Validation Report: a Verdict plus every failing finding, each carrying its
 * own ID (ADR-0005: `LOCAL-*` for Local Checks, the engine's own Rule ID for
 * official findings — never invented or reshaped). JSON is the canonical
 * representation; `renderMarkdown` derives a human-readable rendering from it
 * so the two formats can never drift apart (ADR-0004).
 */

export interface Finding {
  /** `LOCAL-*` for a Local Check, or the official validator's own Rule ID. */
  id: string;
  status: "fail";
  /** Plain-English description of what's wrong. */
  message: string;
  /** A curated plain-English fix, when one exists (ticket #8 populates these). */
  fix?: string;
}

/**
 * PASS only when the official engine ran and found nothing. FAIL if any Local
 * Check failed (this always wins, even if the official engine never ran) or the
 * official engine ran and found a failure. NOT_OFFICIALLY_VALIDATED when Local
 * Checks all passed but the official engine did not run.
 */
export type Verdict = "PASS" | "FAIL" | "NOT_OFFICIALLY_VALIDATED";

export interface ValidationReport {
  verdict: Verdict;
  findings: Finding[];
}

/** The result an official validation engine (injected, see ADR-0003) reports. */
export interface OfficialValidationResult {
  /** Whether the official engine actually ran (e.g. Docker was available). */
  ran: boolean;
  /** Failing findings, only meaningful when `ran` is true. */
  findings: Finding[];
}

export type OfficialValidate = (
  xml: string,
) => OfficialValidationResult | Promise<OfficialValidationResult>;

export interface ValidateDeps {
  /** Injected so it can be faked in tests now and wired to the real engine in #6. */
  officialValidate?: OfficialValidate;
}

function renderFinding(finding: Finding): string {
  const lines = [`- **${finding.id}** — ${finding.message}`];
  if (finding.fix !== undefined) {
    lines.push(`  - Fix: ${finding.fix}`);
  }
  return lines.join("\n");
}

/** Render a Validation Report as Markdown, derived entirely from its JSON. */
export function renderMarkdown(report: ValidationReport): string {
  const lines = [`# Validation Report`, "", `**Verdict:** ${report.verdict}`, ""];

  if (report.findings.length === 0) {
    lines.push("No findings.");
  } else {
    lines.push("## Findings", "");
    lines.push(...report.findings.map(renderFinding));
  }

  return lines.join("\n") + "\n";
}
