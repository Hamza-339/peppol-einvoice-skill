# phorm integration reference

Technical contract for the `phelger/phorm` Docker image that backs official
validation (ADR-0003, implemented in `example/src/officialValidate.ts`). The
ADR records *why* official validation runs through this image; this doc
records *how* to talk to it, verified by hand against the real container.
No secrets or token values are recorded here — generate a fresh one per run.

## What the image is

`phelger/phorm` is not a CLI you run once per document — it's a long-running
Tomcat web service listening on port 8080. `docker inspect` shows its
`Entrypoint`/`Cmd` is `catalina.sh run`; there is no other invocation mode.
The adapter starts one container per document, waits for it to become ready,
makes one HTTP request, then stops it.

## Auth

Every `/api/*` call requires an `X-Token` header matching the
`PHORM_API_REQUIREDTOKEN` environment variable the container was started
with. Omit the header (or start the container without setting that
variable) and every validate call returns `403` with a container log line
reading `The specific token header is missing`. The adapter generates a
random per-run token and passes it both ways — never hardcode one.

## Endpoints used

- `GET /ready` — readiness check. Returns `{"ready": true}` once all ~1800
  built-in rule sets (VES) have loaded. Unauthenticated. Poll this after
  `docker run`; the image takes a few seconds to become ready on a warm
  image cache, longer on first pull.
- `GET /api/get/vesids` — lists every registered VESID. Unauthenticated.
  Useful for rediscovering the current Peppol VESID names if they ever stop
  matching what's below (search the output for `eu.peppol.bis3`).
- `POST /api/validate/{vesid}` — validates the XML document in the request
  body against that VESID. Requires `X-Token`. Send
  `Content-Type: application/xml`; request `Accept: application/json` for
  the JSON body shape below (the API also supports `application/xml`,
  `text/html`, `application/pdf` via `Accept`).

## VESIDs for this skill's document types

- Invoice: `eu.peppol.bis3:invoice:latest-active`
- Credit Note: `eu.peppol.bis3:creditnote:latest-active`

`latest-active` is a pseudo-version phorm resolves to whichever concrete
version (e.g. `2026.11`) is currently active, so the adapter never needs to
track rule-set version bumps by hand. Pick the VESID from the XML's root
element (`<Invoice>` vs `<CreditNote>`) — `detectVesid` in
`example/src/officialValidate.ts` does this with a regex on the root tag.

## Response shape

A validate call returns **HTTP 200 when the document is valid** and
**HTTP 400 when it is invalid** — both with the same JSON body shape; 400
is a completed run, not a failure to run. Any other status (403, 500,
connection refused, etc.) means the engine did not actually run.

Top-level fields that matter: `success` (boolean) and `results`, an array of
validation layers (e.g. `xsd`, then one or more `schematron-xslt2` layers).
Each layer has `items`, an array of:

```json
{
  "errorLevel": "ERROR",
  "errorID": "BR-CO-16",
  "errorText": "[BR-CO-16]-Amount due for payment (BT-115) = ..."
}
```

`errorLevel` is `"SUCCESS"`, `"WARN"`, or `"ERROR"` — only `"ERROR"` items
should become Validation Report findings. `errorID` is the real Peppol Rule
ID (`BR-*`, `PEPPOL-EN16931-R*`, `PEPPOL-COMMON-R*`) and is safe to use
verbatim as a finding ID (ADR-0005). It can be **absent** (`null`) for a
structural `xsd`-layer failure that never reached the Schematron rules at
all — there is no real Rule ID to report in that case.

Observed example rule IDs worth knowing about for the curated rule-fix
catalogue (#8): `PEPPOL-EN16931-R003` (missing BuyerReference/PO reference),
`BR-CO-16` (payable-amount reconciliation), `PEPPOL-COMMON-R041` (malformed
Norwegian organization number — fires on `EndpointID` values using
scheme `0192`), `PEPPOL-COMMON-R043` (malformed Belgian enterprise number —
fires on `EndpointID` values using scheme `0208`).

## Fixture gotcha: `electronicAddress.scheme: "0192"` needs a real-shaped value

Peppol's official rule set requires either a buyer reference or a purchase
order reference (`PEPPOL-EN16931-R003`). `InvoiceInput`/`CreditNoteInput`
expose both as optional fields (`buyerReference`, `orderReference`, #17) —
`build`/`buildCreditNote` reject input that supplies neither.

An `EndpointID` using scheme `0192` is interpreted as a Norwegian
organization number and format-checked (`PEPPOL-COMMON-R041`) regardless of
which party or country it's actually for — `ubl.ts` always serializes
whatever scheme the input specifies, so this isn't a code bug, it's a
consequence of `0192` genuinely being Norway's EAS code. A syntactically
valid 9-digit value with a correct MOD-11 checksum satisfies the check; it
does not need to be a real Norwegian registration. The gated integration
tests in `officialValidate.integration.test.ts` use `"900000006"` for this
reason — don't reuse the placeholder values from the Docker-free fixtures
(`build.test.ts`, `creditNote.test.ts`) when a real `PASS` is needed.

## Local-only (ADR-0003)

The adapter always binds the container's published port to `127.0.0.1`
and only ever calls that local address — no document data leaves the
machine. This is the invariant the ESLint rule in #11 is meant to enforce
mechanically.
