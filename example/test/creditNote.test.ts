import { describe, it, expect } from "vitest";
import { buildCreditNote, validate, InvoiceInputError, type CreditNoteInput } from "../src/index";

/**
 * Synthetic data only — the VAT identifiers below are invented and must never be
 * real taxpayer numbers (project data policy, see ADR-0001).
 */
function minimalCreditNote(): CreditNoteInput {
  return {
    creditNoteNumber: "CN-001",
    issueDate: "2026-01-15",
    currency: "EUR",
    buyerReference: "REF-001",
    seller: {
      name: "Seller Example Ltd",
      vatId: "BE0999999999",
      electronicAddress: { value: "0192:seller-test", scheme: "0192" },
      address: { city: "Brussels", countryCode: "BE" },
    },
    buyer: {
      name: "Buyer Example GmbH",
      vatId: "DE999999999",
      electronicAddress: { value: "0192:buyer-test", scheme: "0192" },
      address: { city: "Berlin", countryCode: "DE" },
    },
    // One line: quantity 2 at 50.00 EUR (5000 cents) each, 25% VAT.
    lines: [{ name: "Widget", quantity: 2, netPriceCents: 5000, vatRate: 25 }],
  };
}

describe("buildCreditNote (minimal Credit Note -> UBL 2.1 XML)", () => {
  it("emits a well-formed Peppol BIS Billing 3.0 Credit Note document", () => {
    const xml = buildCreditNote(minimalCreditNote());

    expect(xml.startsWith("<?xml")).toBe(true);
    expect(xml).toContain(
      "<CreditNote xmlns=\"urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2\"",
    );
    expect(xml.trimEnd().endsWith("</CreditNote>")).toBe(true);
    // Profile markers (BT identifiers that make this Peppol BIS Billing 3.0) — shared with Invoice.
    expect(xml).toContain(
      "<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>",
    );
    expect(xml).toContain(
      "<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>",
    );
    expect(xml).toContain("<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>");
  });

  it("carries the credit note header fields from the canonical input", () => {
    const xml = buildCreditNote(minimalCreditNote());

    expect(xml).toContain("<cbc:ID>CN-001</cbc:ID>");
    expect(xml).toContain("<cbc:IssueDate>2026-01-15</cbc:IssueDate>");
    expect(xml).toContain("<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>");
  });

  it("maps seller and buyer onto the UBL party structures", () => {
    const xml = buildCreditNote(minimalCreditNote());

    expect(xml).toContain("<cbc:RegistrationName>Seller Example Ltd</cbc:RegistrationName>");
    expect(xml).toContain("<cbc:RegistrationName>Buyer Example GmbH</cbc:RegistrationName>");
    expect(xml).toContain("<cbc:EndpointID schemeID=\"0192\">0192:seller-test</cbc:EndpointID>");
    expect(xml).toContain("<cbc:CompanyID>BE0999999999</cbc:CompanyID>");
    expect(xml).toContain("<cbc:IdentificationCode>DE</cbc:IdentificationCode>");
  });

  it("computes monetary totals from integer cents (worked example)", () => {
    // 2 x 5000c = 10000c net; 25% VAT = 2500c; inclusive = 12500c — same worked
    // example as the Invoice fixture, since the arithmetic is document-type-agnostic.
    const xml = buildCreditNote(minimalCreditNote());

    expect(xml).toContain(
      "<cbc:LineExtensionAmount currencyID=\"EUR\">100.00</cbc:LineExtensionAmount>",
    );
    expect(xml).toContain(
      "<cbc:TaxExclusiveAmount currencyID=\"EUR\">100.00</cbc:TaxExclusiveAmount>",
    );
    expect(xml).toContain(
      "<cbc:TaxInclusiveAmount currencyID=\"EUR\">125.00</cbc:TaxInclusiveAmount>",
    );
    expect(xml).toContain(
      "<cbc:PayableAmount currencyID=\"EUR\">125.00</cbc:PayableAmount>",
    );
    expect(xml).toContain("<cbc:TaxAmount currencyID=\"EUR\">25.00</cbc:TaxAmount>");
  });

  it("emits the credit note line with its own tag names, not the Invoice's", () => {
    const xml = buildCreditNote(minimalCreditNote());

    expect(xml).toContain("<cac:CreditNoteLine>");
    expect(xml).toContain("<cbc:CreditedQuantity unitCode=\"C62\">2</cbc:CreditedQuantity>");
    expect(xml).toContain("<cbc:Name>Widget</cbc:Name>");
    expect(xml).toContain("<cbc:PriceAmount currencyID=\"EUR\">50.00</cbc:PriceAmount>");
    expect(xml).not.toContain("cac:InvoiceLine");
    expect(xml).not.toContain("cbc:InvoicedQuantity");
  });

  it("throws InvoiceInputError when creditNoteNumber is missing", () => {
    const input = minimalCreditNote();
    // @ts-expect-error — deliberately removing a required field.
    delete input.creditNoteNumber;

    expect(() => buildCreditNote(input)).toThrow(InvoiceInputError);
    expect(() => buildCreditNote(input)).toThrow(/creditNoteNumber/);
  });
});

describe("validate (Credit Note, Local Checks, Docker-free)", () => {
  it("yields NOT_OFFICIALLY_VALIDATED with no findings for a valid Credit Note and no official validator", async () => {
    const xml = buildCreditNote(minimalCreditNote());
    const report = await validate(xml);

    expect(report.verdict).toBe("NOT_OFFICIALLY_VALIDATED");
    expect(report.findings).toEqual([]);
  });

  it("flags removing the only credit note line as LOCAL-NO-LINES", async () => {
    const xml = buildCreditNote(minimalCreditNote());
    const withoutLine = xml.replace(/<cac:CreditNoteLine>[\s\S]*<\/cac:CreditNoteLine>\n/, "");
    const report = await validate(withoutLine);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-NO-LINES");
  });

  it("flags a tampered payable amount as LOCAL-TOTALS-MISMATCH", async () => {
    const xml = buildCreditNote(minimalCreditNote()).replace(
      '<cbc:PayableAmount currencyID="EUR">125.00</cbc:PayableAmount>',
      '<cbc:PayableAmount currencyID="EUR">999.00</cbc:PayableAmount>',
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-TOTALS-MISMATCH");
  });
});
