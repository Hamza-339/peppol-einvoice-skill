# Canonical field → EN 16931 Business Term mapping

This skill's JSON input (`InvoiceInput` / `CreditNoteInput`, defined in
`example/src/schema.ts`) uses plain-English field names, not Business Term
(BT) numbers — this table is the audit trail back to the standard. The
mapping itself lives as a doc comment on each field in `schema.ts`; this is
a flattened view for lookup. If the two ever disagree, `schema.ts` is correct.

## Party (`Party` — BG-4 seller / BG-7 buyer)

| Field | Business Term |
|---|---|
| `name` | BT-27 (seller) / BT-44 (buyer) — registered legal name |
| `vatId` | BT-31 (seller) / BT-48 (buyer) — VAT identifier |
| `electronicAddress` | BT-34 (seller) / BT-49 (buyer) — electronic address. `value` is a bare identifier, never `scheme:value`; `scheme` codes are listed in `docs/reference/electronic-address-schemes.md` |

## Address (`Address` — BG-5 seller / BG-8 buyer)

| Field | Business Term |
|---|---|
| `street` | BT-35 / BT-50 — street name |
| `city` | BT-37 / BT-52 — city |
| `postalZone` | BT-38 / BT-53 — postal zone / ZIP |
| `countryCode` | BT-40 / BT-55 — ISO 3166-1 alpha-2 country code |

## Document references (`DocumentReferences` — shared by both document types)

| Field | Business Term |
|---|---|
| `buyerReference` | BT-10 — buyer's own reference |
| `orderReference` | BT-13 — purchase order reference |

Peppol's official rule set requires at least one of the two (`PEPPOL-EN16931-R003`,
see `docs/reference/rule-fixes.md`).

## Invoice line (`InvoiceLineInput` — BG-25, shared by both document types)

| Field | Business Term |
|---|---|
| `id` | BT-126 — line identifier |
| `name` | BT-153 — item name |
| `quantity` | BT-129 — invoiced quantity |
| `unitCode` | BT-130 — unit of measure code (UN/ECE Rec 20) |
| `netPriceCents` | BT-146 — net price per unit |
| `vatRate` | BT-152 — VAT rate percentage |
| `vatCategory` | BT-151 — VAT category code |

## Invoice (`InvoiceInput`)

| Field | Business Term |
|---|---|
| `invoiceNumber` | BT-1 — invoice number |
| `issueDate` | BT-2 — issue date |
| `dueDate` | BT-9 — payment due date |
| `currency` | BT-5 — document currency (ISO 4217) |
| `seller` | BG-4 |
| `buyer` | BG-7 |
| `lines` | BG-25 |

## Credit Note (`CreditNoteInput`)

Same shape family as `InvoiceInput` (same `Party`/`Address`/`ElectronicAddress`,
same line shape), minus `dueDate` — a credit note reduces an amount owed, so
BT-9 doesn't apply.

| Field | Business Term |
|---|---|
| `creditNoteNumber` | BT-1 — credit note number |
| `issueDate` | BT-2 — issue date |
| `currency` | BT-5 — document currency (ISO 4217) |
| `seller` | BG-4 |
| `buyer` | BG-7 |
| `lines` | BG-25 |
