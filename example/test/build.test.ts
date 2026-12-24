import { describe, it, expect } from "vitest";
import { build, InvoiceInputError, type InvoiceInput } from "../src/index";

/**
 * Synthetic data only — the VAT identifiers below are invented and must never be
 * real taxpayer numbers (project data policy, see ADR-0001).
 */
function minimalInvoice(): InvoiceInput {
  return {
    invoiceNumber: "INV-001",
    issueDate: "2026-01-15",
    currency: "EUR",
    buyerReference: "REF-001",
    seller: {
      name: "Seller Example Ltd",
      vatId: "BE0999999999",
      electronicAddress: { value: "seller-test", scheme: "0192" },
      address: {
        street: "1 Test Street",
        city: "Brussels",
        postalZone: "1000",
        countryCode: "BE",
      },
    },
    buyer: {
      name: "Buyer Example GmbH",
      vatId: "DE999999999",
      electronicAddress: { value: "buyer-test", scheme: "0192" },
      address: {
        street: "2 Example Allee",
        city: "Berlin",
        postalZone: "10115",
        countryCode: "DE",
      },
    },
    // One line: quantity 2 at 50.00 EUR (5000 cents) each, 25% VAT.
    lines: [{ name: "Widget", quantity: 2, netPriceCents: 5000, vatRate: 25 }],
  };
}

describe("build (minimal Invoice -> UBL 2.1 XML)", () => {
  it("emits a well-formed Peppol BIS Billing 3.0 Invoice document", () => {
    const xml = build(minimalInvoice());

    expect(xml.startsWith("<?xml")).toBe(true);
    expect(xml).toContain(
      "<Invoice xmlns=\"urn:oasis:names:specification:ubl:schema:xsd:Invoice-2\"",
    );
    expect(xml.trimEnd().endsWith("</Invoice>")).toBe(true);
    // Profile markers (BT identifiers that make this Peppol BIS Billing 3.0).
    expect(xml).toContain(
      "<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>",
    );
    expect(xml).toContain(
      "<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>",
    );
  });

  it("carries the invoice header fields from the canonical input", () => {
    const xml = build(minimalInvoice());

    expect(xml).toContain("<cbc:ID>INV-001</cbc:ID>");
    expect(xml).toContain("<cbc:IssueDate>2026-01-15</cbc:IssueDate>");
    expect(xml).toContain("<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>");
    expect(xml).toContain("<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>");
  });

  it("maps seller and buyer onto the UBL party structures", () => {
    const xml = build(minimalInvoice());

    expect(xml).toContain("<cbc:RegistrationName>Seller Example Ltd</cbc:RegistrationName>");
    expect(xml).toContain("<cbc:RegistrationName>Buyer Example GmbH</cbc:RegistrationName>");
    expect(xml).toContain("<cbc:EndpointID schemeID=\"0192\">seller-test</cbc:EndpointID>");
    expect(xml).toContain("<cbc:CompanyID>BE0999999999</cbc:CompanyID>");
    // Buyer country.
    expect(xml).toContain("<cbc:IdentificationCode>DE</cbc:IdentificationCode>");
  });

  it("computes monetary totals from integer cents (worked example)", () => {
    // 2 x 5000c = 10000c net; 25% VAT = 2500c; inclusive = 12500c.
    const xml = build(minimalInvoice());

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
    // Tax total (BT-110) is 25.00.
    expect(xml).toContain("<cbc:TaxAmount currencyID=\"EUR\">25.00</cbc:TaxAmount>");
  });

  it("emits the invoice line with its price and item", () => {
    const xml = build(minimalInvoice());

    expect(xml).toContain("<cbc:ID>1</cbc:ID>");
    expect(xml).toContain("<cbc:InvoicedQuantity unitCode=\"C62\">2</cbc:InvoicedQuantity>");
    expect(xml).toContain("<cbc:Name>Widget</cbc:Name>");
    expect(xml).toContain("<cbc:PriceAmount currencyID=\"EUR\">50.00</cbc:PriceAmount>");
  });

  it("escapes XML special characters in text values", () => {
    const input = minimalInvoice();
    input.seller.name = "Marks & Spencer <Ltd>";
    const xml = build(input);

    expect(xml).toContain(
      "<cbc:RegistrationName>Marks &amp; Spencer &lt;Ltd&gt;</cbc:RegistrationName>",
    );
    expect(xml).not.toContain("Marks & Spencer <Ltd>");
  });

  describe("rejects malformed input", () => {
    it("throws InvoiceInputError when a required field is missing", () => {
      const input = minimalInvoice();
      // @ts-expect-error — deliberately removing a required field.
      delete input.invoiceNumber;

      expect(() => build(input)).toThrow(InvoiceInputError);
      expect(() => build(input)).toThrow(/invoiceNumber/);
    });

    it("throws when there are no invoice lines", () => {
      const input = minimalInvoice();
      input.lines = [];

      expect(() => build(input)).toThrow(/at least one line/i);
    });

    it("throws when a monetary amount is not an integer (cents must be integers)", () => {
      const input = minimalInvoice();
      input.lines[0]!.netPriceCents = 50.5;

      expect(() => build(input)).toThrow(/integer/i);
    });

    it("throws when neither buyerReference nor orderReference is supplied", () => {
      const input = minimalInvoice();
      delete input.buyerReference;

      expect(() => build(input)).toThrow(InvoiceInputError);
      expect(() => build(input)).toThrow(/buyerReference|orderReference/);
    });

    it("throws when electronicAddress.value duplicates its own scheme as a prefix", () => {
      const input = minimalInvoice();
      input.seller.electronicAddress = { value: "0192:seller-test", scheme: "0192" };

      expect(() => build(input)).toThrow(InvoiceInputError);
      expect(() => build(input)).toThrow(/electronicAddress\.value/);
    });
  });

  describe("buyer/order reference (#17 — required by the official rule set)", () => {
    it("serializes the buyer reference as a BuyerReference element", () => {
      const xml = build(minimalInvoice());

      expect(xml).toContain("<cbc:BuyerReference>REF-001</cbc:BuyerReference>");
    });

    it("serializes an order reference instead, when that's what was supplied", () => {
      const input = minimalInvoice();
      delete input.buyerReference;
      input.orderReference = "PO-001";

      const xml = build(input);

      expect(xml).toContain("<cac:OrderReference>");
      expect(xml).toContain("<cbc:ID>PO-001</cbc:ID>");
      expect(xml).not.toContain("cbc:BuyerReference");
    });

    it("serializes both when both are supplied", () => {
      const input = minimalInvoice();
      input.orderReference = "PO-001";

      const xml = build(input);

      expect(xml).toContain("<cbc:BuyerReference>REF-001</cbc:BuyerReference>");
      expect(xml).toContain("<cbc:ID>PO-001</cbc:ID>");
    });
  });
});
