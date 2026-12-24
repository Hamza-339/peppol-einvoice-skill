import type { CreditNoteInput, DocumentReferences, InvoiceInput, InvoiceLineInput, Party } from "./schema";
import { InvoiceInputError } from "./errors";
import { computeTotals } from "./totals";
import { serializeCreditNote, serializeInvoice } from "./ubl";

export { InvoiceInputError } from "./errors";

function requireString(value: unknown, field: string): void {
  if (typeof value !== "string" || value.trim() === "") {
    throw new InvoiceInputError(`${field} is required`);
  }
}

function validateParty(party: Party | undefined, role: string): void {
  if (party === undefined || party === null) {
    throw new InvoiceInputError(`${role} is required`);
  }
  requireString(party.name, `${role}.name`);
  requireString(party.electronicAddress?.value, `${role}.electronicAddress.value`);
  requireString(party.electronicAddress?.scheme, `${role}.electronicAddress.scheme`);
  const { value, scheme } = party.electronicAddress ?? {};
  if (typeof value === "string" && typeof scheme === "string" && value.startsWith(`${scheme}:`)) {
    throw new InvoiceInputError(
      `${role}.electronicAddress.value must be a bare identifier, not prefixed with its own scheme ("${scheme}:") — the scheme already has its own field`,
    );
  }
  requireString(party.address?.city, `${role}.address.city`);
  requireString(party.address?.countryCode, `${role}.address.countryCode`);
}

/**
 * The official Peppol rule set requires either a buyer reference or a
 * purchase order reference (#17: PEPPOL-EN16931-R003) — shared by both
 * document types, since the requirement isn't specific to either.
 */
function validateReferences(input: DocumentReferences): void {
  const hasBuyerReference = typeof input.buyerReference === "string" && input.buyerReference.trim() !== "";
  const hasOrderReference = typeof input.orderReference === "string" && input.orderReference.trim() !== "";
  if (!hasBuyerReference && !hasOrderReference) {
    throw new InvoiceInputError("either buyerReference or orderReference is required");
  }
}

/** Shared by both document types (#7): a line's own fields carry no document-specific meaning. */
function validateLines(lines: InvoiceLineInput[] | undefined): void {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new InvoiceInputError("a document must have at least one line");
  }
  lines.forEach((line, index) => {
    requireString(line.name, `lines[${index}].name`);
    if (typeof line.quantity !== "number" || !Number.isFinite(line.quantity)) {
      throw new InvoiceInputError(`lines[${index}].quantity must be a number`);
    }
    if (typeof line.vatRate !== "number" || !Number.isFinite(line.vatRate)) {
      throw new InvoiceInputError(`lines[${index}].vatRate must be a number`);
    }
  });
}

function validateInvoice(input: InvoiceInput): void {
  if (input === undefined || input === null) {
    throw new InvoiceInputError("invoice input is required");
  }
  requireString(input.invoiceNumber, "invoiceNumber");
  requireString(input.issueDate, "issueDate");
  requireString(input.currency, "currency");
  validateReferences(input);
  validateParty(input.seller, "seller");
  validateParty(input.buyer, "buyer");
  validateLines(input.lines);
}

function validateCreditNote(input: CreditNoteInput): void {
  if (input === undefined || input === null) {
    throw new InvoiceInputError("credit note input is required");
  }
  requireString(input.creditNoteNumber, "creditNoteNumber");
  requireString(input.issueDate, "issueDate");
  requireString(input.currency, "currency");
  validateReferences(input);
  validateParty(input.seller, "seller");
  validateParty(input.buyer, "buyer");
  validateLines(input.lines);
}

/**
 * Build a Peppol BIS Billing 3.0 UBL 2.1 Invoice XML string from canonical JSON.
 *
 * Throws {@link InvoiceInputError} when a required field is missing or malformed.
 * Money is integer cents throughout (ADR-0002). This is the `build` half of the
 * two-step build/validate workflow (ADR-0004); it does not validate conformance.
 */
export function build(input: InvoiceInput): string {
  validateInvoice(input);
  const totals = computeTotals(input);
  return serializeInvoice(input, totals);
}

/**
 * Build a Peppol BIS Billing 3.0 UBL 2.1 Credit Note XML string from
 * canonical JSON (#7) — the Credit Note counterpart of {@link build}. Same
 * error, money, and build/validate contracts.
 */
export function buildCreditNote(input: CreditNoteInput): string {
  validateCreditNote(input);
  const totals = computeTotals(input);
  return serializeCreditNote(input, totals);
}
