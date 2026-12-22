# Verdict / Validation Report contract

The shape `validate()` returns (`ValidationReport`, `Finding`, `Verdict` in
`example/src/report.ts`). JSON is the canonical representation;
`renderMarkdown(report)` derives a Markdown rendering from it for humans and
agent chat, so the two can never drift apart (`docs/adr/0004-two-step-workflow-and-report-format.md`).

## `Finding`

```ts
interface Finding {
  id: string;        // LOCAL-* for a Local Check, or the official validator's own Rule ID
  status: "fail";
  message: string;   // plain-English description of what's wrong
  fix?: string;       // a curated plain-English fix, when one exists (docs/reference/rule-fixes.md)
}
```

The ID namespace is never blurred (`CODING_STANDARDS.md`'s "Finding ID
namespaces" invariant): `LOCAL-*` for a Local Check, the real `BR-*` /
`PEPPOL-EN16931-R*` / `PEPPOL-COMMON-R*` Rule ID for an official finding —
never invented or reshaped. Every finding always carries its ID, mapped to a
fix or falling back to the raw message, but the ID itself is never omitted.

## `Verdict`

One of three states, never conflated (`CODING_STANDARDS.md`'s "Verdict
integrity" invariant):

- **`PASS`** — the official Docker-based engine actually ran and every rule
  passed.
- **`FAIL`** — any Local Check failed, or the official engine ran and found
  a failure. Always wins, even if the official engine never ran.
- **`NOT_OFFICIALLY_VALIDATED`** — every Local Check passed, but the official
  engine didn't run (e.g. Docker unavailable), so Peppol conformance itself
  is still unconfirmed. Never reported as `PASS` — "looks structurally fine"
  and "is Peppol-conformant" are different claims.

## `ValidationReport`

```ts
interface ValidationReport {
  verdict: Verdict;
  findings: Finding[];
}
```

One `findings` entry per Local Check ID or official Rule ID.

## Official engine as an injected dependency

`validate(xml, deps?)` always runs Local Checks; the official engine runs
only when `deps.officialValidate` is supplied (`ValidateDeps`,
`OfficialValidate`, `OfficialValidationResult` in `example/src/report.ts`).
Pass `createDockerOfficialValidate()` (`example/src/officialValidate.ts`) to
wire in the real `phelger/phorm` Docker container, documented in
`docs/phorm-integration.md`, or a fake in tests — see
`docs/adr/0003-local-docker-validation-with-node-fallback.md` for why
official validation is injected rather than hard-wired.
