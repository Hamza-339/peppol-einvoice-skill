import { runLocalChecks } from "./localChecks";
import { applyCuratedFixes } from "./ruleFixes";
import type { ValidateDeps, ValidationReport } from "./report";

/**
 * Validate a UBL Invoice/Credit Note XML string, producing a Validation
 * Report. Local Checks always run; the official validation engine runs only
 * when `deps.officialValidate` is supplied — pass `createDockerOfficialValidate()`
 * (see `./officialValidate`) to wire in the real `phelger/phorm` Docker engine,
 * or a fake for tests. This is the `validate` half of the two-step
 * build/validate workflow (ADR-0004).
 */
export async function validate(xml: string, deps: ValidateDeps = {}): Promise<ValidationReport> {
  const localFindings = runLocalChecks(xml);

  const official = deps.officialValidate !== undefined
    ? await deps.officialValidate(xml)
    : { ran: false, findings: [] };

  // Curated fixes (ADR-0005) only apply to real official Rule IDs; Local
  // Checks already carry a clear message from the source.
  const findings = [...localFindings, ...applyCuratedFixes(official.findings)];

  const verdict =
    localFindings.length > 0 || official.findings.length > 0
      ? "FAIL"
      : official.ran
        ? "PASS"
        : "NOT_OFFICIALLY_VALIDATED";

  return { verdict, findings };
}
