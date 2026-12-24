import { build } from "../src/build";
import type { CreditNoteInput, InvoiceInput } from "../src/schema";

/**
 * Shared fixtures for the curated rule-fix catalogue (ADR-0005, #8): one
 * deliberately broken document per `RULE_FIXES` entry, used by both the
 * Docker-gated integration suite (`officialValidate.integration.test.ts`,
 * which confirms each one fires its exact Rule ID against the real engine)
 * and the Docker-free coverage guard (`ruleFixesCoverage.test.ts`, which
 * only checks every catalogue entry has a case here at all). Kept out of
 * `*.test.ts` naming so vitest's `test/**\/*.test.ts` glob doesn't try to
 * run it as its own test file.
 */

/**
 * Made-up data only (ADR-0001). `electronicAddress.scheme` "0192" is the
 * Peppol EAS code for a Norwegian organization number, which the official
 * rule set format-checks regardless of the party's actual country — "900000006"
 * is a syntactically valid (correct MOD-11 checksum) 9-digit value chosen only
 * to satisfy that format check, not a real registration (#17, docs/phorm-integration.md).
 */
export function wellFormedInvoice(): InvoiceInput {
  return {
    invoiceNumber: "INV-001",
    issueDate: "2026-01-15",
    currency: "EUR",
    buyerReference: "REF-001",
    seller: {
      name: "Seller Example Ltd",
      vatId: "BE0999999999",
      electronicAddress: { value: "900000006", scheme: "0192" },
      address: { city: "Brussels", countryCode: "BE" },
    },
    buyer: {
      name: "Buyer Example GmbH",
      vatId: "DE999999999",
      electronicAddress: { value: "900000006", scheme: "0192" },
      address: { city: "Berlin", countryCode: "DE" },
    },
    lines: [{ name: "Widget", quantity: 2, netPriceCents: 5000, vatRate: 25 }],
  };
}

export function wellFormedCreditNote(): CreditNoteInput {
  const invoice = wellFormedInvoice();
  return {
    creditNoteNumber: "CN-001",
    issueDate: invoice.issueDate,
    currency: invoice.currency,
    buyerReference: "REF-001",
    seller: invoice.seller,
    buyer: invoice.buyer,
    lines: invoice.lines,
  };
}

export const GOOD_INVOICE_XML = build(wellFormedInvoice());

/**
 * The worked example from SKILL.md's "Worked example" section, kept here so
 * the Docker-gated suite can confirm the exact document shown to an agent
 * actually passes the real engine. Made-up data only (ADR-0001): both
 * parties use EAS scheme `0208` (Belgian enterprise number) with synthetic
 * but correctly MOD-97-checksummed values, not real registrations.
 */
export function skillWorkedExampleInvoice(): InvoiceInput {
  return {
    invoiceNumber: "2026-BE-0001",
    issueDate: "2026-03-10",
    currency: "EUR",
    buyerReference: "PO-4482",
    seller: {
      name: "Vermeulen Software BV",
      vatId: "BE0123456749",
      electronicAddress: { value: "0123456749", scheme: "0208" },
      address: { street: "Meir 12", city: "Antwerp", postalZone: "2000", countryCode: "BE" },
    },
    buyer: {
      name: "Dubois Consulting SRL",
      vatId: "BE1234567005",
      electronicAddress: { value: "1234567005", scheme: "0208" },
      address: { street: "Rue de la Loi 4", city: "Liège", postalZone: "4000", countryCode: "BE" },
    },
    lines: [{ name: "Consulting services", quantity: 10, netPriceCents: 7500, vatRate: 21 }],
  };
}

/** Same document minus BuyerReference — passes every Local Check, fails only PEPPOL-EN16931-R003. */
export const BAD_INVOICE_XML = GOOD_INVOICE_XML.replace("  <cbc:BuyerReference>REF-001</cbc:BuyerReference>\n", "");

/**
 * One deliberately broken document per curated rule-fix catalogue entry
 * (docs/reference/rule-fixes.md, #8) — each tamper was confirmed by hand to
 * fire exactly the named Rule ID against the real phorm engine before being
 * added here. Each tampers only the single total/reference the rule covers.
 */
export const RULE_FIX_CASES: Record<string, string> = {
  "BR-CO-10": GOOD_INVOICE_XML.replace(
    '<cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>\n    <cac:Item>',
    '<cbc:LineExtensionAmount currencyID="EUR">999.00</cbc:LineExtensionAmount>\n    <cac:Item>',
  ),
  "BR-CO-13": GOOD_INVOICE_XML.replace(
    '<cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount>',
    '<cbc:TaxExclusiveAmount currencyID="EUR">999.00</cbc:TaxExclusiveAmount>',
  ),
  "BR-CO-15": GOOD_INVOICE_XML.replace(
    '<cbc:TaxInclusiveAmount currencyID="EUR">125.00</cbc:TaxInclusiveAmount>',
    '<cbc:TaxInclusiveAmount currencyID="EUR">999.00</cbc:TaxInclusiveAmount>',
  ),
  "BR-CO-16": GOOD_INVOICE_XML.replace(
    '<cbc:PayableAmount currencyID="EUR">125.00</cbc:PayableAmount>',
    '<cbc:PayableAmount currencyID="EUR">999.00</cbc:PayableAmount>',
  ),
  "BR-CO-17": GOOD_INVOICE_XML.replace(
    '<cbc:TaxAmount currencyID="EUR">25.00</cbc:TaxAmount>\n      <cac:TaxCategory>',
    '<cbc:TaxAmount currencyID="EUR">99.00</cbc:TaxAmount>\n      <cac:TaxCategory>',
  ),
  "PEPPOL-EN16931-R003": BAD_INVOICE_XML,
  "PEPPOL-COMMON-R041": GOOD_INVOICE_XML.replaceAll("900000006", "123456789"),
  // scheme 0208 (Belgian enterprise number) requires a 10-digit value; the
  // 9-digit Norwegian placeholder is the wrong length for it either way.
  "PEPPOL-COMMON-R043": GOOD_INVOICE_XML.replaceAll('schemeID="0192"', 'schemeID="0208"'),
};
