# EU E-Invoice (Peppol) Builder

An agent skill that teaches an AI agent to add Peppol BIS Billing 3.0 e-invoicing to Node.js/TypeScript apps: structured JSON in, UBL XML and a validation report out.

## Language

**Peppol BIS Billing 3.0**:
The Peppol network's billing specification — a country-independent specialization (CIUS) of EN 16931, expressed as UBL 2.1 XML. This is the only invoicing profile this skill targets.
_Avoid_: "Peppol format", "the standard" (ambiguous — there are several standards involved)

**EN 16931**:
The European semantic data model for electronic invoices that Peppol BIS Billing 3.0 specializes. Defines the Business Terms (BTs) and Business Groups (BGs) this skill's JSON input maps onto.

**UBL 2.1**:
The XML syntax Peppol BIS Billing 3.0 documents are serialized in. This skill outputs UBL 2.1 XML; it does not support the alternative CII syntax.
_Avoid_: "the XML" (be specific about which syntax)

**Invoice**:
A Peppol BIS Billing 3.0 document requesting payment. One of the two document types this skill builds in v1.

**Credit Note**:
A Peppol BIS Billing 3.0 document reversing or reducing a prior Invoice. The second of the two document types this skill builds in v1.

**Rule ID**:
The identifier an official validation engine attaches to a failed business rule (e.g. an EN 16931 `BR-*` rule or a Peppol-specific `PEPPOL-EN16931-R*` rule). Every finding in the Validation Report shows its Rule ID — if a curated plain-English fix exists it's shown too, otherwise the finding falls back to the raw validator message, but the Rule ID itself is never omitted.
_Avoid_: using a Rule ID-shaped string for a Local Check — they must stay visibly distinct.

**Local Check**:
A structural or arithmetic check this skill runs in Node itself (mandatory field presence, integer-cent totals reconciliation, basic format sanity), without needing Docker. Not a substitute for the official rule set — deliberately narrow, never reimplementing Schematron logic.

**Local Check ID**:
The identifier a Local Check attaches to its finding, prefixed `LOCAL-` (e.g. `LOCAL-TOTALS-MISMATCH`) so it's never mistaken for an official Rule ID.

**Verdict**:
The overall outcome of a Validation Report: **PASS** (the official Docker-based engine ran and every rule passed), **FAIL** (any Local Check failed, or the official engine ran and found a failure — FAIL always wins over "couldn't fully check"), or **NOT OFFICIALLY VALIDATED** (all Local Checks passed but the official engine didn't run, so Peppol conformance itself is still unconfirmed).

**Validation Report**:
The output this skill produces after building a document: a Verdict plus every finding (Local Check or official Rule ID) with a plain-English fix where one is curated. Emitted as structured JSON (the canonical, machine-readable source of truth — one `findings` entry per Rule ID or Local Check ID, each carrying its own status and fix) with a Markdown rendering generated from that JSON for humans and agent chat.
