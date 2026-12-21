import { runLocalChecks } from "./localChecks";
import type { ValidateDeps, ValidationReport } from "./report";

/**
 * Validate a UBL Invoice/Credit Note XML string, producing a Validation
 * Report. Local Checks always run; the official validation engine runs only
 * when `deps.officialValidate` is supplied (wired to the real Docker engine in
 * #6) — this is the `validate` half of the two-step build/validate workflow
 * (ADR-0004).
 */
export async function validate(xml: string, deps: ValidateDeps = {}): Promise<ValidationReport> {
  const localFindings = runLocalChecks(xml);

  const official = deps.officialValidate !== undefined
    ? await deps.officialValidate(xml)
    : { ran: false, findings: [] };

  const findings = [...localFindings, ...official.findings];

  const verdict =
    localFindings.length > 0 || official.findings.length > 0
      ? "FAIL"
      : official.ran
        ? "PASS"
        : "NOT_OFFICIALLY_VALIDATED";

  return { verdict, findings };
}
