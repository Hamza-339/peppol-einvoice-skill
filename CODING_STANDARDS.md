# Coding Standards

Read during review. These are the project's correctness invariants that no linter catches today — cross-cutting judgement calls a reviewer must verify by reading the diff. Each points to the ADR that is its single source of truth; read that ADR for the full reasoning.

## Invariants

**Verdict integrity** (ADR-0004) — A Validation Report's Verdict is `PASS` only when the official Docker engine actually ran and every rule passed. Docker absent → `NOT OFFICIALLY VALIDATED`, never `PASS`. Any failed Local Check forces `FAIL`, which outranks `NOT OFFICIALLY VALIDATED`. Reject any code path that can report `PASS` without the official engine having run.

**Local-only validation** (ADR-0003) — Document/invoice data is never transmitted to a hosted or external service. Official validation runs only against the locally self-hosted Docker engine. Reject any network call that sends document data off-machine, including "convenient" hosted validators.

**Money is integer cents** (ADR-0002) — All monetary amounts are integers in the minor currency unit, end to end. Reject floats or decimal arithmetic on money; conversion to/from the caller's representation happens only at the boundary.

**Finding ID namespaces** (ADR-0005) — Local Check findings carry a `LOCAL-*` ID; official findings carry the engine's real Rule ID (`BR-*`, `PEPPOL-EN16931-R*`). Rule IDs are never invented or reshaped, and `LOCAL-*` must stay visibly distinct from them. Every finding always carries its ID — mapped to a plain-English fix or falling back to the raw message.

## Mechanical enforcement (planned — tracked in #11)

The lint/type toolchain now exists (landed in #4), so two invariants above are slated to become deterministic checks, tracked in issue #11. Until that lands, reviewers still enforce them by reading the diff. When #11 closes, delete the matching lines here:

- **Money is integer cents** → a branded `Cents` type so a plain `number` (and any float) is rejected by `tsc`.
- **Local-only validation** → a lint rule banning external-host fetch/HTTP in the validation path.
