import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { Finding } from "./report";
import { amountToCents } from "./money";
import { asArray, asRecord, textOf } from "./xmlRead";

/**
 * Local Checks (ADR-0003): fast, Docker-free checks that always run first —
 * mandatory field presence, integer-cent totals reconciliation, and basic
 * format sanity. Deliberately narrow: never reimplements the official
 * Schematron rules. Operates on the XML text directly (not on the canonical
 * JSON `build` was given), since the ticket's own `build` step is meant to let
 * a caller hand-edit the XML before validating. Runs identically for an
 * Invoice or a Credit Note (#7) — the two document types share every
 * structural and arithmetic rule Local Checks cover; only the document root
 * element and the line element's tag name differ.
 */

const ALLOWED_VAT_CATEGORIES = new Set(["S", "Z", "E", "AE", "K", "G", "O", "L", "M"]);

/** The UBL document root element name, keyed to the line element it contains. */
const LINE_ELEMENT_BY_ROOT: Record<string, string> = {
  Invoice: "cac:InvoiceLine",
  CreditNote: "cac:CreditNoteLine",
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Keep every leaf value — amounts included — as a string. Amounts are
  // converted to cents via `amountToCents`, never via float parsing.
  parseTagValue: false,
  parseAttributeValue: false,
});

function fail(id: string, message: string): Finding {
  return { id, status: "fail", message };
}

/** The registration name (BT-27/BT-44) nested under a party wrapper, e.g. `cac:AccountingSupplierParty`. */
function registrationNameOf(invoice: Record<string, unknown>, partyWrapper: string): string | undefined {
  const party = asRecord(invoice[partyWrapper])?.["cac:Party"];
  const legalEntity = asRecord(party)?.["cac:PartyLegalEntity"];
  return textOf(asRecord(legalEntity)?.["cbc:RegistrationName"]);
}

export function runLocalChecks(xml: string): Finding[] {
  const wellFormed = XMLValidator.validate(xml);
  if (wellFormed !== true) {
    return [fail("LOCAL-MALFORMED-XML", `The document is not well-formed XML: ${wellFormed.err.msg}`)];
  }

  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [fail("LOCAL-MALFORMED-XML", "The document is not well-formed XML.")];
  }

  const rootName = Object.keys(LINE_ELEMENT_BY_ROOT).find((name) => doc[name] !== undefined);
  if (rootName === undefined) {
    return [fail("LOCAL-MISSING-ROOT", "No <Invoice> or <CreditNote> root element was found.")];
  }
  const invoice = doc[rootName] as Record<string, unknown>;
  const lineElementName = LINE_ELEMENT_BY_ROOT[rootName]!;

  const findings: Finding[] = [];

  // --- Required field presence ---

  const invoiceNumber = textOf(invoice["cbc:ID"]);
  if (invoiceNumber === undefined || invoiceNumber.trim() === "") {
    findings.push(fail("LOCAL-MISSING-INVOICE-NUMBER", "The document is missing its <cbc:ID> (invoice/credit note number)."));
  }

  const issueDate = textOf(invoice["cbc:IssueDate"]);
  if (issueDate === undefined || issueDate.trim() === "") {
    findings.push(fail("LOCAL-MISSING-ISSUE-DATE", "The document is missing its <cbc:IssueDate>."));
  }

  const currency = textOf(invoice["cbc:DocumentCurrencyCode"]);
  if (currency === undefined || currency.trim() === "") {
    findings.push(fail("LOCAL-MISSING-CURRENCY", "The document is missing its <cbc:DocumentCurrencyCode>."));
  } else if (!/^[A-Z]{3}$/.test(currency)) {
    findings.push(
      fail(
        "LOCAL-INVALID-CURRENCY-FORMAT",
        `<cbc:DocumentCurrencyCode> must be a 3-letter ISO 4217 code, got "${currency}".`,
      ),
    );
  }

  const sellerName = registrationNameOf(invoice, "cac:AccountingSupplierParty");
  if (sellerName === undefined || sellerName.trim() === "") {
    findings.push(fail("LOCAL-MISSING-SELLER-NAME", "The seller's registration name is missing."));
  }

  const buyerName = registrationNameOf(invoice, "cac:AccountingCustomerParty");
  if (buyerName === undefined || buyerName.trim() === "") {
    findings.push(fail("LOCAL-MISSING-BUYER-NAME", "The buyer's registration name is missing."));
  }

  const lines = asArray(invoice[lineElementName] as Record<string, unknown> | Record<string, unknown>[] | undefined);
  if (lines.length === 0) {
    findings.push(fail("LOCAL-NO-LINES", `A document must have at least one <${lineElementName}>.`));
  }

  // --- Basic format sanity: VAT category codes ---

  for (const [index, line] of lines.entries()) {
    const category = textOf(
      ((line["cac:Item"] as Record<string, unknown> | undefined)?.["cac:ClassifiedTaxCategory"] as
        | Record<string, unknown>
        | undefined)?.["cbc:ID"],
    );
    if (category !== undefined && !ALLOWED_VAT_CATEGORIES.has(category)) {
      findings.push(
        fail(
          "LOCAL-INVALID-VAT-CATEGORY",
          `Line ${index + 1} has VAT category "${category}", which is not a recognised Peppol BIS category code.`,
        ),
      );
    }
  }

  // --- Integer-cent totals reconciliation ---
  // Only attempted when the structural pieces above are present — a document
  // missing its lines or totals has already been flagged above.

  const monetaryTotal = invoice["cac:LegalMonetaryTotal"] as Record<string, unknown> | undefined;
  const taxTotalEl = invoice["cac:TaxTotal"] as Record<string, unknown> | undefined;

  if (lines.length > 0 && monetaryTotal !== undefined) {
    const lineCentsList = lines.map((line) => amountToCents(textOf(line["cbc:LineExtensionAmount"]) ?? ""));
    const declaredLineExtension = amountToCents(textOf(monetaryTotal["cbc:LineExtensionAmount"]) ?? "");
    const taxExclusive = amountToCents(textOf(monetaryTotal["cbc:TaxExclusiveAmount"]) ?? "");
    const taxInclusive = amountToCents(textOf(monetaryTotal["cbc:TaxInclusiveAmount"]) ?? "");
    const payable = amountToCents(textOf(monetaryTotal["cbc:PayableAmount"]) ?? "");
    const taxTotal = amountToCents(textOf(taxTotalEl?.["cbc:TaxAmount"]) ?? "");

    // Tax subtotals (one per VAT category) sit between line extensions and the
    // tax total in the reconciliation chain (ticket #5: "line extensions ->
    // tax subtotals -> tax total -> payable amount") — skipping them would let
    // a tampered subtotal pass as long as the top-level TaxAmount still adds up.
    const subtotals = asArray(taxTotalEl?.["cac:TaxSubtotal"] as Record<string, unknown> | Record<string, unknown>[] | undefined);
    const subtotalTaxableCentsList = subtotals.map((s) => amountToCents(textOf(s["cbc:TaxableAmount"]) ?? ""));
    const subtotalTaxCentsList = subtotals.map((s) => amountToCents(textOf(s["cbc:TaxAmount"]) ?? ""));

    const amounts = [
      declaredLineExtension,
      taxExclusive,
      taxInclusive,
      payable,
      taxTotal,
      ...lineCentsList,
      ...subtotalTaxableCentsList,
      ...subtotalTaxCentsList,
    ];
    if (amounts.some((a) => a === null)) {
      findings.push(fail("LOCAL-TOTALS-MISMATCH", "One or more monetary amounts are not valid two-decimal-place figures."));
    } else {
      const sumOfLines = lineCentsList.reduce<number>((sum, c) => sum + (c as number), 0);
      const sumOfSubtotalTaxable = subtotalTaxableCentsList.reduce<number>((sum, c) => sum + (c as number), 0);
      const sumOfSubtotalTax = subtotalTaxCentsList.reduce<number>((sum, c) => sum + (c as number), 0);
      const checks: Array<[boolean, string]> = [
        [sumOfLines === declaredLineExtension, "the sum of line extension amounts does not match the document's line extension total"],
        [declaredLineExtension === taxExclusive, "the tax-exclusive amount does not match the line extension total"],
        [sumOfSubtotalTaxable === declaredLineExtension, "the sum of tax subtotal taxable amounts does not match the line extension total"],
        [sumOfSubtotalTax === taxTotal, "the sum of tax subtotal tax amounts does not match the document's tax total"],
        [(taxExclusive as number) + (taxTotal as number) === taxInclusive, "the tax-inclusive amount does not equal tax-exclusive plus tax total"],
        [taxInclusive === payable, "the payable amount does not equal the tax-inclusive amount"],
      ];
      for (const [ok, reason] of checks) {
        if (!ok) {
          findings.push(fail("LOCAL-TOTALS-MISMATCH", `Totals do not reconcile: ${reason}.`));
        }
      }
    }
  } else if (monetaryTotal === undefined) {
    findings.push(fail("LOCAL-MISSING-TOTALS", "The document is missing its <cac:LegalMonetaryTotal>."));
  }

  return findings;
}
