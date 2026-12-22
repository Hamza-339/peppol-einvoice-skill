import { describe, it, expect } from "vitest";
import {
  build,
  buildCreditNote,
  validate,
  type InvoiceInput,
  type CreditNoteInput,
} from "../src/index";
import { createDockerOfficialValidate, isDockerAvailable } from "../src/officialValidate";

/**
 * Made-up data only (ADR-0001). `electronicAddress.scheme` "0192" is the
 * Peppol EAS code for a Norwegian organization number, which the official
 * rule set format-checks regardless of the party's actual country — "900000006"
 * is a syntactically valid (correct MOD-11 checksum) 9-digit value chosen only
 * to satisfy that format check, not a real registration (#17, docs/phorm-integration.md).
 */
function wellFormedInvoice(): InvoiceInput {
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

function wellFormedCreditNote(): CreditNoteInput {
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

const GOOD_INVOICE_XML = build(wellFormedInvoice());

/** Same document minus BuyerReference — passes every Local Check, fails only PEPPOL-EN16931-R003. */
const BAD_INVOICE_XML = GOOD_INVOICE_XML.replace("  <cbc:BuyerReference>REF-001</cbc:BuyerReference>\n", "");

/**
 * One deliberately broken document per curated rule-fix catalogue entry
 * (docs/reference/rule-fixes.md, #8) — each tamper was confirmed by hand to
 * fire exactly the named Rule ID against the real phorm engine before being
 * added here. Each tampers only the single total/reference the rule covers.
 */
const RULE_FIX_CASES: Record<string, string> = {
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
};

const dockerAvailable = await isDockerAvailable();

describe.skipIf(!dockerAvailable)(
  "official validation via the real phorm container (gated on Docker)",
  () => {
    it(
      "yields PASS with no findings for a well-formed Invoice built via build()",
      async () => {
        const report = await validate(GOOD_INVOICE_XML, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("PASS");
        expect(report.findings).toEqual([]);
      },
      120_000,
    );

    it(
      "yields FAIL with the real official Rule ID when a required reference is missing",
      async () => {
        const report = await validate(BAD_INVOICE_XML, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("FAIL");
        expect(report.findings.map((f) => f.id)).toContain("PEPPOL-EN16931-R003");
      },
      120_000,
    );

    it(
      "yields PASS with no findings for a well-formed Credit Note built via buildCreditNote()",
      async () => {
        const xml = buildCreditNote(wellFormedCreditNote());
        const report = await validate(xml, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("PASS");
        expect(report.findings).toEqual([]);
      },
      120_000,
    );

    it.each(Object.entries(RULE_FIX_CASES))(
      "fires %s against the real engine, with its curated fix attached",
      async (ruleId, xml) => {
        const report = await validate(xml, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("FAIL");
        const finding = report.findings.find((f) => f.id === ruleId);
        expect(finding).toBeDefined();
        expect(finding?.fix).toBeDefined();
      },
      120_000,
    );
  },
);
