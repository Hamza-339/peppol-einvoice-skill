/**
 * Canonical JSON input for the EU e-invoice (Peppol) builder.
 *
 * This is the skill's own plain-English shape — it is NOT keyed by EN 16931
 * Business Term (BT) numbers. The BT each field maps onto is noted in a comment
 * so the input stays auditable against the standard (see the internal mapping in
 * `ubl.ts`). All monetary amounts are integers in the minor currency unit
 * (cents), per ADR-0002.
 */

/** A postal address (BG-5 seller / BG-8 buyer). */
export interface Address {
  /** BT-35 / BT-50 — street name. */
  street?: string;
  /** BT-37 / BT-52 — city. */
  city: string;
  /** BT-38 / BT-53 — postal zone / ZIP. */
  postalZone?: string;
  /** BT-40 / BT-55 — ISO 3166-1 alpha-2 country code. Mandatory. */
  countryCode: string;
}

/** An electronic address (BT-34 seller / BT-49 buyer). */
export interface ElectronicAddress {
  /** The address value. */
  value: string;
  /** The Peppol Electronic Address Scheme (EAS) code, e.g. "0192". */
  scheme: string;
}

/** A trading party — seller (BG-4) or buyer (BG-7). */
export interface Party {
  /** BT-27 (seller) / BT-44 (buyer) — registered legal name. Mandatory. */
  name: string;
  /** BT-31 (seller) / BT-48 (buyer) — VAT identifier. Synthetic only. */
  vatId?: string;
  /** BT-34 (seller) / BT-49 (buyer) — electronic address. Mandatory in Peppol. */
  electronicAddress: ElectronicAddress;
  /** The party's postal address. */
  address: Address;
}

/** A single invoice line (BG-25). */
export interface InvoiceLineInput {
  /** BT-126 — line identifier. Auto-numbered from 1 when omitted. */
  id?: string;
  /** BT-153 — item name. Mandatory. */
  name: string;
  /** BT-129 — invoiced quantity. */
  quantity: number;
  /** BT-130 — unit of measure code (UN/ECE Rec 20). Defaults to "C62" (piece). */
  unitCode?: string;
  /** BT-146 — net price per unit, in integer cents. */
  netPriceCents: number;
  /** BT-152 — VAT rate as a percentage, e.g. 25 for 25%. */
  vatRate: number;
  /** BT-151 — VAT category code. Defaults to "S" (standard rate). */
  vatCategory?: string;
}

/**
 * BT-10 (buyer reference) and BT-13 (purchase order reference). The official
 * Peppol rule set requires at least one of the two (#17) — shared by both
 * document types since the requirement isn't specific to either, and used
 * structurally (not just by `InvoiceInput`/`CreditNoteInput`) by the
 * validation and serialization code that handles either reference.
 */
export interface DocumentReferences {
  /** BT-10 — the buyer's own reference for this document. */
  buyerReference?: string;
  /** BT-13 — the buyer's purchase order reference. */
  orderReference?: string;
}

/** A complete minimal Invoice (document type v1). */
export interface InvoiceInput extends DocumentReferences {
  /** BT-1 — invoice number. Mandatory. */
  invoiceNumber: string;
  /** BT-2 — issue date, ISO "YYYY-MM-DD". Mandatory. */
  issueDate: string;
  /** BT-9 — payment due date, ISO "YYYY-MM-DD". */
  dueDate?: string;
  /** BT-5 — document currency, ISO 4217 code. Mandatory. */
  currency: string;
  /** Seller (BG-4). */
  seller: Party;
  /** Buyer (BG-7). */
  buyer: Party;
  /** Invoice lines (BG-25). At least one is required. */
  lines: InvoiceLineInput[];
}

/**
 * A complete minimal Credit Note (document type v1) — the same shape family
 * as {@link InvoiceInput} (#7): same `Party`/`Address`/`ElectronicAddress`
 * and the same line shape, since a Credit Note line carries no information
 * an Invoice line doesn't. It has no `dueDate`: a credit note reduces an
 * amount owed, so BT-9 (payment due date) doesn't apply to it.
 */
export interface CreditNoteInput extends DocumentReferences {
  /** BT-1 — credit note number. Mandatory. */
  creditNoteNumber: string;
  /** BT-2 — issue date, ISO "YYYY-MM-DD". Mandatory. */
  issueDate: string;
  /** BT-5 — document currency, ISO 4217 code. Mandatory. */
  currency: string;
  /** Seller (BG-4). */
  seller: Party;
  /** Buyer (BG-7). */
  buyer: Party;
  /** Credit note lines (BG-25). At least one is required. */
  lines: InvoiceLineInput[];
}
