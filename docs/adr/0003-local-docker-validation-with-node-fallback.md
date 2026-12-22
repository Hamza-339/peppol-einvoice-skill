# Validate via a self-hosted Docker image, never a hosted API; run Node-level checks regardless

Official Peppol BIS Billing 3.0 validation runs through a locally self-hosted Docker image — `phelger/phorm` (Apache-2.0, actively maintained, bundles the current `phive-rules` version of the official OpenPeppol Schematron rule set) — never a third-party hosted API. Invoice data is synthetic in this project, but the skill is meant to be embedded in apps that may handle real invoice data, so sending that data to any external service by default is unacceptable regardless of a hosted validator's own trustworthiness.

Because Docker availability can't be assumed everywhere the skill runs, a separate set of Node-only checks (mandatory field presence, integer-cent arithmetic reconciliation, basic format sanity) always runs first and is the baseline the report falls back on when Docker isn't available. The report must never claim a document **PASSES** Peppol validation unless the official Docker-based engine actually ran and passed it — a report produced without Docker available is explicitly labelled **NOT OFFICIALLY VALIDATED**, not PASS, so a caller can never mistake "looks structurally fine" for "is actually Peppol-conformant."

easybill's `peppol-bis-billing-validator` Docker image was considered and rejected: it wraps the same official rules but its image hasn't been updated in over a year and its currentness against the ruleset mandatory from Dec 2026 is unverified.

See `docs/phorm-integration.md` for the verified `phelger/phorm` API contract (auth, endpoints, VESIDs, response shape) that `example/src/officialValidate.ts` implements against.
