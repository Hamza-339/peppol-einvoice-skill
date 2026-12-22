import { describe, it, expect } from "vitest";
import { build, validate, type InvoiceInput, type OfficialValidationResult } from "../src/index";

function minimalInvoice(): InvoiceInput {
  return {
    invoiceNumber: "INV-001",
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
    lines: [{ name: "Widget", quantity: 2, netPriceCents: 5000, vatRate: 25 }],
  };
}

describe("validate (Local Checks, Docker-free)", () => {
  it("yields NOT_OFFICIALLY_VALIDATED with no findings for a valid Invoice and no official validator", async () => {
    const xml = build(minimalInvoice());
    const report = await validate(xml);

    expect(report.verdict).toBe("NOT_OFFICIALLY_VALIDATED");
    expect(report.findings).toEqual([]);
  });

  it("flags a missing invoice number as FAIL with LOCAL-MISSING-INVOICE-NUMBER", async () => {
    const xml = build(minimalInvoice()).replace("<cbc:ID>INV-001</cbc:ID>", "");
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-INVOICE-NUMBER");
  });

  it("flags a currency code that isn't 3 letters as LOCAL-INVALID-CURRENCY-FORMAT", async () => {
    const xml = build(minimalInvoice()).replace(
      "<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>",
      "<cbc:DocumentCurrencyCode>EU</cbc:DocumentCurrencyCode>",
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-INVALID-CURRENCY-FORMAT");
  });

  it("flags an unrecognised VAT category code as LOCAL-INVALID-VAT-CATEGORY", async () => {
    const xml = build(minimalInvoice()).replace(
      /<cac:ClassifiedTaxCategory>\s*<cbc:ID>S<\/cbc:ID>/,
      (match) => match.replace("<cbc:ID>S</cbc:ID>", "<cbc:ID>ZZ</cbc:ID>"),
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-INVALID-VAT-CATEGORY");
  });

  it("flags a tampered payable amount as LOCAL-TOTALS-MISMATCH", async () => {
    const xml = build(minimalInvoice()).replace(
      '<cbc:PayableAmount currencyID="EUR">125.00</cbc:PayableAmount>',
      '<cbc:PayableAmount currencyID="EUR">999.00</cbc:PayableAmount>',
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-TOTALS-MISMATCH");
  });

  it("flags a missing issue date as LOCAL-MISSING-ISSUE-DATE", async () => {
    const xml = build(minimalInvoice()).replace("<cbc:IssueDate>2026-01-15</cbc:IssueDate>", "");
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-ISSUE-DATE");
  });

  it("flags a missing seller registration name as LOCAL-MISSING-SELLER-NAME", async () => {
    const xml = build(minimalInvoice()).replace(
      "<cbc:RegistrationName>Seller Example Ltd</cbc:RegistrationName>",
      "",
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-SELLER-NAME");
  });

  it("flags a missing buyer registration name as LOCAL-MISSING-BUYER-NAME", async () => {
    const xml = build(minimalInvoice()).replace(
      "<cbc:RegistrationName>Buyer Example GmbH</cbc:RegistrationName>",
      "",
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-BUYER-NAME");
  });

  it("flags a missing LegalMonetaryTotal as LOCAL-MISSING-TOTALS", async () => {
    const xml = build(minimalInvoice()).replace(
      /<cac:LegalMonetaryTotal>[\s\S]*?<\/cac:LegalMonetaryTotal>\n/,
      "",
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-TOTALS");
  });

  it("flags a tampered tax subtotal as LOCAL-TOTALS-MISMATCH even when the top-level tax total still adds up", async () => {
    // Corrupt only the TaxSubtotal's TaxableAmount, leaving TaxTotal/TaxAmount
    // (the top-level figure) untouched — a reconciliation chain that stops at
    // the tax total would miss this.
    const xml = build(minimalInvoice()).replace(
      '<cbc:TaxableAmount currencyID="EUR">100.00</cbc:TaxableAmount>',
      '<cbc:TaxableAmount currencyID="EUR">50.00</cbc:TaxableAmount>',
    );
    const report = await validate(xml);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-TOTALS-MISMATCH");
  });

  it("flags removing the only invoice line as LOCAL-NO-LINES", async () => {
    const xml = build(minimalInvoice());
    const withoutLine = xml.replace(/<cac:InvoiceLine>[\s\S]*<\/cac:InvoiceLine>\n/, "");
    const report = await validate(withoutLine);

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-NO-LINES");
  });

  it("lists every failing finding, not just the first", async () => {
    const xml = build(minimalInvoice())
      .replace("<cbc:ID>INV-001</cbc:ID>", "")
      .replace(
        "<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>",
        "<cbc:DocumentCurrencyCode>EU</cbc:DocumentCurrencyCode>",
      );
    const report = await validate(xml);

    const ids = report.findings.map((f) => f.id);
    expect(ids).toContain("LOCAL-MISSING-INVOICE-NUMBER");
    expect(ids).toContain("LOCAL-INVALID-CURRENCY-FORMAT");
  });

  it("reports LOCAL-MALFORMED-XML instead of throwing on unparsable input", async () => {
    const report = await validate("<Invoice><cbc:ID>unterminated");

    expect(report.verdict).toBe("FAIL");
    expect(report.findings.map((f) => f.id)).toContain("LOCAL-MALFORMED-XML");
  });

  describe("injected official-validation dependency", () => {
    it("yields PASS when Local Checks pass and the official validator ran and passed", async () => {
      const xml = build(minimalInvoice());
      const officialValidate = (): OfficialValidationResult => ({ ran: true, findings: [] });

      const report = await validate(xml, { officialValidate });

      expect(report.verdict).toBe("PASS");
      expect(report.findings).toEqual([]);
    });

    it("yields FAIL with the official Rule ID when the official validator ran and found a failure", async () => {
      const xml = build(minimalInvoice());
      const officialValidate = (): OfficialValidationResult => ({
        ran: true,
        findings: [{ id: "BR-CO-10", status: "fail", message: "some official rule failed" }],
      });

      const report = await validate(xml, { officialValidate });

      expect(report.verdict).toBe("FAIL");
      expect(report.findings.map((f) => f.id)).toContain("BR-CO-10");
    });

    it("yields FAIL (not NOT_OFFICIALLY_VALIDATED) when a Local Check fails even though the official validator did not run", async () => {
      const xml = build(minimalInvoice()).replace("<cbc:ID>INV-001</cbc:ID>", "");
      const officialValidate = (): OfficialValidationResult => ({ ran: false, findings: [] });

      const report = await validate(xml, { officialValidate });

      expect(report.verdict).toBe("FAIL");
    });

    it("yields FAIL (not PASS) when a Local Check fails even though the official validator ran and found nothing", async () => {
      const xml = build(minimalInvoice()).replace("<cbc:ID>INV-001</cbc:ID>", "");
      const officialValidate = (): OfficialValidationResult => ({ ran: true, findings: [] });

      const report = await validate(xml, { officialValidate });

      expect(report.verdict).toBe("FAIL");
      expect(report.findings.map((f) => f.id)).toContain("LOCAL-MISSING-INVOICE-NUMBER");
    });

    it("attaches the curated fix (ADR-0005) to an official finding whose Rule ID is in the catalogue", async () => {
      const xml = build(minimalInvoice());
      const officialValidate = (): OfficialValidationResult => ({
        ran: true,
        findings: [{ id: "BR-CO-16", status: "fail", message: "amount due is wrong" }],
      });

      const report = await validate(xml, { officialValidate });

      const finding = report.findings.find((f) => f.id === "BR-CO-16");
      expect(finding?.fix).toBeDefined();
    });

    it("leaves an official finding without a catalogue entry without a fix", async () => {
      const xml = build(minimalInvoice());
      const officialValidate = (): OfficialValidationResult => ({
        ran: true,
        findings: [{ id: "BR-CO-25", status: "fail", message: "some uncatalogued rule failed" }],
      });

      const report = await validate(xml, { officialValidate });

      const finding = report.findings.find((f) => f.id === "BR-CO-25");
      expect(finding?.fix).toBeUndefined();
    });
  });
});
