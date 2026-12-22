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
  },
);
