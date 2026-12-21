import type { InvoiceInput, Party } from "./schema";
import { InvoiceInputError } from "./errors";
import { computeTotals } from "./totals";
import { serializeInvoice } from "./ubl";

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
  requireString(party.address?.city, `${role}.address.city`);
  requireString(party.address?.countryCode, `${role}.address.countryCode`);
}

function validate(input: InvoiceInput): void {
  if (input === undefined || input === null) {
    throw new InvoiceInputError("invoice input is required");
  }
  requireString(input.invoiceNumber, "invoiceNumber");
  requireString(input.issueDate, "issueDate");
  requireString(input.currency, "currency");
  validateParty(input.seller, "seller");
  validateParty(input.buyer, "buyer");

  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new InvoiceInputError("an invoice must have at least one line");
  }
  input.lines.forEach((line, index) => {
    requireString(line.name, `lines[${index}].name`);
    if (typeof line.quantity !== "number" || !Number.isFinite(line.quantity)) {
      throw new InvoiceInputError(`lines[${index}].quantity must be a number`);
    }
    if (typeof line.vatRate !== "number" || !Number.isFinite(line.vatRate)) {
      throw new InvoiceInputError(`lines[${index}].vatRate must be a number`);
    }
  });
}

/**
 * Build a Peppol BIS Billing 3.0 UBL 2.1 Invoice XML string from canonical JSON.
 *
 * Throws {@link InvoiceInputError} when a required field is missing or malformed.
 * Money is integer cents throughout (ADR-0002). This is the `build` half of the
 * two-step build/validate workflow (ADR-0004); it does not validate conformance.
 */
export function build(input: InvoiceInput): string {
  validate(input);
  const totals = computeTotals(input);
  return serializeInvoice(input, totals);
}
