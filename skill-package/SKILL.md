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
no network transmission).

## Installing this skill into your project

This folder is self-contained: `src/` and `test/` are the full working
implementation (TypeScript, Vitest), not a pointer to somewhere else.

1. Copy this entire folder into your project (e.g. as `vendor/peppol-einvoice/`).
2. Inside the copy, run `npm install` then `npm run check` (typecheck + lint +
   test) to confirm it runs standalone before you wire it into your app.
3. Either import straight from the copied `src/index.ts`, or copy the
   functions you need into your own source tree — there's no build step or
   published package; it's plain TypeScript with one runtime dependency
   (`fast-xml-parser`, declared in `package.json`).
4. Keep `src/`, `test/`, and `docs/` together if you move things around —
   the reference docs below point at `src/*.ts` by relative path, and the
   tests import from `src/` with relative paths too.

## Workflow

Building and validating are two separate steps, so the generated XML can be
inspected or hand-edited in between, and validation can be re-run on its own:

1. **Build**: call `build(invoiceInput)` or `buildCreditNote(creditNoteInput)`
   with the canonical JSON shape (`InvoiceInput` / `CreditNoteInput` in
   `src/schema.ts`) to get a UBL XML string. Throws `InvoiceInputError` on
   missing/malformed required fields. All monetary amounts are integer
   cents, never floats — conversion to/from your own representation happens
   only at the boundary. Field-by-field mapping to EN 16931 Business Terms:
   `docs/reference/business-terms.md`.
2. **Validate**: call `validate(xml, deps?)` to get a `ValidationReport`.
   Local Checks (structural/arithmetic, Docker-free) always run. Pass
   `{ officialValidate: createDockerOfficialValidate() }` (from
   `src/officialValidate.ts`) to also run the real Peppol rule set against a
   locally self-hosted `phelger/phorm` Docker container — no document data
   ever leaves the machine; see `docs/phorm-integration.md` for the
   container's API contract. Report shape, Verdict semantics, and how
   curated fixes attach to findings: `docs/reference/validation-report.md`.
3. **Read the report**: `renderMarkdown(report)` renders the JSON report for
   a human or agent chat. Every finding keeps its ID; a mapped Rule ID also
   carries a plain-English fix (`docs/reference/rule-fixes.md`) — if a
   finding has no curated fix, read its raw `message` and the Rule ID itself
   (searchable against the EN 16931 / Peppol BIS 3.0 rule text) rather than
   guessing.

The working implementation and its tests live in `src/` and `test/` — read
there for exact function signatures and behavior; this file is the pointer,
not a copy of the code.

## Terminology

- **Peppol BIS Billing 3.0**: the Peppol network's billing specification —
  a country-independent specialization of EN 16931, expressed as UBL 2.1
  XML. The only invoicing profile this skill targets.
- **EN 16931**: the European semantic data model for electronic invoices
  that Peppol BIS Billing 3.0 specializes. Defines the Business Terms (BTs)
  and Business Groups (BGs) this skill's JSON input maps onto.
- **UBL 2.1**: the XML syntax these documents are serialized in (not CII).
- **Rule ID**: the identifier an official validation engine attaches to a
  failed business rule (e.g. `BR-*`, `PEPPOL-EN16931-R*`). Always shown on a
  finding, mapped to a curated fix or falling back to the raw message.
- **Local Check**: a structural or arithmetic check this skill runs in Node
  itself, without Docker — not a substitute for the official rule set.
  Its finding ID is prefixed `LOCAL-` so it's never mistaken for a real
  Rule ID.
- **Verdict**: `PASS` (the official Docker-based engine ran and every rule
  passed), `FAIL` (any Local Check failed, or the official engine ran and
  found a failure — always wins), or `NOT_OFFICIALLY_VALIDATED` (all Local
  Checks passed but the official engine didn't run, so Peppol conformance
  itself is still unconfirmed — never reported as `PASS`).
