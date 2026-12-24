---
name: peppol-einvoice
description: Add EU Peppol BIS Billing 3.0 e-invoicing to a Node.js/TypeScript app — build a structured JSON Invoice or Credit Note into UBL 2.1 XML, validate it, and read the Validation Report. Use when a user wants to generate, issue, or validate a Peppol/EN 16931 e-invoice or credit note, or needs to interpret a Peppol validation failure (a BR-* or PEPPOL-EN16931-R* Rule ID).
---

# EU E-Invoice (Peppol) Builder

Turns a plain-English JSON Invoice or Credit Note into Peppol BIS Billing 3.0
UBL 2.1 XML, then validates it. This is **technical guidance for producing a
structurally and semantically conformant document — not tax or legal
advice.** It does not determine what VAT treatment, invoicing obligation, or
legal requirement applies to any real transaction; confirm those with a tax
advisor or legal counsel.

Scope: Invoice and Credit Note only, one document per call, single-currency,
UBL/EN 16931 syntax only (no CII, no country-specific CIUS like XRechnung,
no network transmission). Full reasoning in `docs/adr/0001-v1-scope-boundaries.md`.

## Installing this skill into another project

This repo doubles as the skill package: everything `SKILL.md` and the
reference docs point at (`example/`, `docs/`, `GLOSSARY.md`,
`CODING_STANDARDS.md`) resolves by relative path from the repo root, so the
whole repo can be copied as-is.

1. Copy this repo (minus `.git/`) into your project, e.g. as
   `vendor/peppol-einvoice/`.
2. Inside the copy, `cd example && npm install && npm run check`
   (typecheck + lint + test) to confirm it runs standalone before wiring it
   into your app.
3. Either import from the copied `example/src/index.ts`, or copy the
   functions you need into your own source tree — there's no build step or
   published package; it's plain TypeScript with one runtime dependency
   (`fast-xml-parser`, declared in `example/package.json`).
4. Keep `example/`, `docs/`, `GLOSSARY.md`, and `CODING_STANDARDS.md`
   together if you move things around — the links in this file and in
   `docs/reference/*.md` are repo-root-relative.

If you still have the dev repo (not just a copied-out package) checked out,
`node scripts/build-standalone-skill.mjs` assembles a copy of exactly this
subset into `dist/standalone-skill/` instead of copying the whole repo by
hand. That script lives in the dev repo only — it is not part of the
package this file describes, so don't expect it once you're working from a
copy.

## Workflow

Building and validating are two separate steps (`docs/adr/0004-two-step-workflow-and-report-format.md`),
so the generated XML can be inspected or hand-edited in between, and
validation can be re-run on its own:

1. **Build**: call `build(invoiceInput)` or `buildCreditNote(creditNoteInput)`
   with the canonical JSON shape (`InvoiceInput` / `CreditNoteInput` in
   `example/src/schema.ts`) to get a UBL XML string. Throws
   `InvoiceInputError` on missing/malformed required fields. All monetary
   amounts are integer cents, never floats (`docs/adr/0002-money-as-integer-cents.md`).
   Field-by-field mapping to EN 16931 Business Terms: `docs/reference/business-terms.md`.
2. **Validate**: call `validate(xml, deps?)` to get a `ValidationReport`.
   Local Checks (structural/arithmetic, Docker-free) always run. Pass
   `{ officialValidate: createDockerOfficialValidate() }` (from
   `example/src/officialValidate.ts`) to also run the real Peppol rule set
   against a locally self-hosted `phelger/phorm` Docker container — no
   document data ever leaves the machine (`docs/adr/0003-local-docker-validation-with-node-fallback.md`).
   Report shape, Verdict semantics, and how curated fixes attach to findings:
   `docs/reference/validation-report.md`.
3. **Read the report**: `renderMarkdown(report)` renders the JSON report for
   a human or agent chat. Every finding keeps its ID; a mapped Rule ID also
   carries a plain-English fix (`docs/reference/rule-fixes.md`) — if a finding
   has no curated fix, read its raw `message` and the Rule ID itself (searchable
   against the EN 16931 / Peppol BIS 3.0 rule text) rather than guessing.

The working implementation and its tests live in `example/` (TypeScript,
Vitest) — read there for exact function signatures and behavior; this file
is the pointer, not a copy of the code.

## Worked example

A complete, made-up (ADR-0001) Belgian Invoice — both parties use EAS scheme
`0208` (Belgian enterprise number, not `0192`; see
`docs/reference/electronic-address-schemes.md`) with synthetic but
correctly-checksummed values, not real registrations:

```json
{
  "invoiceNumber": "2026-BE-0001",
  "issueDate": "2026-03-10",
  "currency": "EUR",
  "buyerReference": "PO-4482",
  "seller": {
    "name": "Vermeulen Software BV",
    "vatId": "BE0123456749",
    "electronicAddress": { "value": "0123456749", "scheme": "0208" },
    "address": { "street": "Meir 12", "city": "Antwerp", "postalZone": "2000", "countryCode": "BE" }
  },
  "buyer": {
    "name": "Dubois Consulting SRL",
    "vatId": "BE1234567005",
    "electronicAddress": { "value": "1234567005", "scheme": "0208" },
    "address": { "street": "Rue de la Loi 4", "city": "Liège", "postalZone": "4000", "countryCode": "BE" }
  },
  "lines": [{ "name": "Consulting services", "quantity": 10, "netPriceCents": 7500, "vatRate": 21 }]
}
```

`build()` turns this into UBL XML; `validate()` with
`createDockerOfficialValidate()` yields `PASS` with no findings against the
real `phelger/phorm` engine — confirmed by the Docker-gated case in
`example/test/officialValidate.integration.test.ts`.

## Terminology

Use `GLOSSARY.md` at the repo root for exact terms (Rule ID vs Local Check ID,
Verdict, Validation Report) — don't drift to synonyms it explicitly avoids.
