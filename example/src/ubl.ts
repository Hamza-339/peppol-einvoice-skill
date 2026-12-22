import type { CreditNoteInput, DocumentReferences, InvoiceInput, Party } from "./schema";
import type { ComputedTotals } from "./totals";
import { centsToAmount } from "./money";
import { leaf, node, renderDocument, type XmlElement } from "./xml";

/**
 * Serializes the canonical model into a Peppol BIS Billing 3.0 UBL 2.1
 * Invoice or Credit Note (#7). This module is the single place the canonical
 * fields map onto EN 16931 Business Terms; the BT for each element is noted
 * inline. The two document types share the same CustomizationID/ProfileID,
 * party structure, tax total, and monetary total — only the document root
 * (namespace + type code) and the line element's tag names differ.
 */

const INVOICE_NS = {
  xmlns: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
  "xmlns:cac": "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  "xmlns:cbc": "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
};

const CREDIT_NOTE_NS = {
  xmlns: "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2",
  "xmlns:cac": "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  "xmlns:cbc": "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
};

const CUSTOMIZATION_ID =
  "urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0";
const PROFILE_ID = "urn:fdc:peppol.eu:2017:poacc:billing:01:1.0";
const INVOICE_TYPE_CODE = "380"; // commercial invoice (BT-3)
const CREDIT_NOTE_TYPE_CODE = "381"; // credit note (BT-3)
const VAT_SCHEME = "VAT";

/** A UBL amount element: integer cents rendered as a decimal with a currency attribute. */
function amountLeaf(name: string, cents: number, currency: string): XmlElement {
  return leaf(name, centsToAmount(cents), { currencyID: currency });
}

function taxScheme(): XmlElement {
  return node("cac:TaxScheme", [leaf("cbc:ID", VAT_SCHEME)]);
}

/**
 * BT-10 (buyer reference) and BT-13 (order reference), in UBL document order:
 * `cbc:BuyerReference` is a simple leaf, `cac:OrderReference` wraps its `cbc:ID`.
 * Both sit between `cbc:DocumentCurrencyCode` and the first party block.
 * Shared by both document types (#17) — neither reference is document-type-specific.
 */
function referenceElements(input: DocumentReferences): (XmlElement | undefined)[] {
  return [
    input.buyerReference !== undefined ? leaf("cbc:BuyerReference", input.buyerReference) : undefined,
    input.orderReference !== undefined
      ? node("cac:OrderReference", [leaf("cbc:ID", input.orderReference)])
      : undefined,
  ];
}

function partyAddress(party: Party): XmlElement {
  return node("cac:PostalAddress", [
    party.address.street !== undefined ? leaf("cbc:StreetName", party.address.street) : undefined,
    leaf("cbc:CityName", party.address.city),
    party.address.postalZone !== undefined
      ? leaf("cbc:PostalZone", party.address.postalZone)
      : undefined,
    // BT-40 / BT-55 — country code.
    node("cac:Country", [leaf("cbc:IdentificationCode", party.address.countryCode)]),
  ]);
}

function partyElement(party: Party): XmlElement {
  return node("cac:Party", [
    // BT-34 / BT-49 — electronic address.
    leaf("cbc:EndpointID", party.electronicAddress.value, {
      schemeID: party.electronicAddress.scheme,
    }),
    node("cac:PartyName", [leaf("cbc:Name", party.name)]),
    partyAddress(party),
    // BT-31 / BT-48 — VAT identifier, when present.
    party.vatId !== undefined
      ? node("cac:PartyTaxScheme", [leaf("cbc:CompanyID", party.vatId), taxScheme()])
      : undefined,
    // BT-27 / BT-44 — registered legal name.
    node("cac:PartyLegalEntity", [leaf("cbc:RegistrationName", party.name)]),
  ]);
}

function taxTotal(totals: ComputedTotals, currency: string): XmlElement {
  const subtotals = totals.subtotals.map((s) =>
    node("cac:TaxSubtotal", [
      amountLeaf("cbc:TaxableAmount", s.taxableCents, currency),
      amountLeaf("cbc:TaxAmount", s.taxCents, currency),
      node("cac:TaxCategory", [
        leaf("cbc:ID", s.category),
        leaf("cbc:Percent", String(s.rate)),
        taxScheme(),
      ]),
    ]),
  );

  return node("cac:TaxTotal", [
    // BT-110 — total VAT amount.
    amountLeaf("cbc:TaxAmount", totals.taxTotalCents, currency),
    ...subtotals,
  ]);
}

function monetaryTotal(totals: ComputedTotals, currency: string): XmlElement {
  return node("cac:LegalMonetaryTotal", [
    amountLeaf("cbc:LineExtensionAmount", totals.lineExtensionCents, currency),
    amountLeaf("cbc:TaxExclusiveAmount", totals.taxExclusiveCents, currency),
    amountLeaf("cbc:TaxInclusiveAmount", totals.taxInclusiveCents, currency),
    amountLeaf("cbc:PayableAmount", totals.payableCents, currency),
  ]);
}

/**
 * Line elements for either document type: an Invoice's `cac:InvoiceLine`
 * carries `cbc:InvoicedQuantity`, a Credit Note's `cac:CreditNoteLine`
 * carries `cbc:CreditedQuantity` — otherwise byte-for-byte the same shape.
 */
function documentLines(
  totals: ComputedTotals,
  currency: string,
  lineElementName: string,
  quantityElementName: string,
): XmlElement[] {
  return totals.lines.map((line) =>
    node(lineElementName, [
      leaf("cbc:ID", line.id),
      leaf(quantityElementName, String(line.quantity), { unitCode: line.unitCode }),
      amountLeaf("cbc:LineExtensionAmount", line.lineExtensionCents, currency),
      node("cac:Item", [
        leaf("cbc:Name", line.name),
        node("cac:ClassifiedTaxCategory", [
          leaf("cbc:ID", line.vatCategory),
          leaf("cbc:Percent", String(line.vatRate)),
          taxScheme(),
        ]),
      ]),
      node("cac:Price", [
        amountLeaf("cbc:PriceAmount", line.netPriceCents, currency),
      ]),
    ]),
  );
}

export function serializeInvoice(input: InvoiceInput, totals: ComputedTotals): string {
  const currency = input.currency;
  const root = node(
    "Invoice",
    [
      leaf("cbc:CustomizationID", CUSTOMIZATION_ID),
      leaf("cbc:ProfileID", PROFILE_ID),
      leaf("cbc:ID", input.invoiceNumber),
      leaf("cbc:IssueDate", input.issueDate),
      input.dueDate !== undefined ? leaf("cbc:DueDate", input.dueDate) : undefined,
      leaf("cbc:InvoiceTypeCode", INVOICE_TYPE_CODE),
      leaf("cbc:DocumentCurrencyCode", currency),
      ...referenceElements(input),
      node("cac:AccountingSupplierParty", [partyElement(input.seller)]),
      node("cac:AccountingCustomerParty", [partyElement(input.buyer)]),
      taxTotal(totals, currency),
      monetaryTotal(totals, currency),
      ...documentLines(totals, currency, "cac:InvoiceLine", "cbc:InvoicedQuantity"),
    ],
    INVOICE_NS,
  );

  return renderDocument(root);
}

export function serializeCreditNote(input: CreditNoteInput, totals: ComputedTotals): string {
  const currency = input.currency;
  const root = node(
    "CreditNote",
    [
      leaf("cbc:CustomizationID", CUSTOMIZATION_ID),
      leaf("cbc:ProfileID", PROFILE_ID),
      leaf("cbc:ID", input.creditNoteNumber),
      leaf("cbc:IssueDate", input.issueDate),
      leaf("cbc:CreditNoteTypeCode", CREDIT_NOTE_TYPE_CODE),
      leaf("cbc:DocumentCurrencyCode", currency),
      ...referenceElements(input),
      node("cac:AccountingSupplierParty", [partyElement(input.seller)]),
      node("cac:AccountingCustomerParty", [partyElement(input.buyer)]),
      taxTotal(totals, currency),
      monetaryTotal(totals, currency),
      ...documentLines(totals, currency, "cac:CreditNoteLine", "cbc:CreditedQuantity"),
    ],
    CREDIT_NOTE_NS,
  );

  return renderDocument(root);
}
