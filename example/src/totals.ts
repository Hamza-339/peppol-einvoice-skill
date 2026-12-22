import type { InvoiceLineInput } from "./schema";
import { assertIntegerCents } from "./money";

/**
 * Derives the monetary figures a UBL document needs from its canonical lines,
 * all in integer cents. Identical for an Invoice or a Credit Note (#7) — this
 * only ever reads `lines`, so it's typed structurally rather than against
 * either document's full input shape. No allowances, charges, or prepaid
 * amounts in v1, so the chain is simply: line extensions -> tax per category
 * -> inclusive -> payable.
 */

export interface ComputedLine {
  id: string;
  name: string;
  quantity: number;
  unitCode: string;
  netPriceCents: number;
  vatRate: number;
  vatCategory: string;
  lineExtensionCents: number;
}

export interface TaxSubtotal {
  category: string;
  rate: number;
  taxableCents: number;
  taxCents: number;
}

export interface ComputedTotals {
  lines: ComputedLine[];
  subtotals: TaxSubtotal[];
  lineExtensionCents: number;
  taxExclusiveCents: number;
  taxTotalCents: number;
  taxInclusiveCents: number;
  payableCents: number;
}

const DEFAULT_UNIT_CODE = "C62"; // one / piece (UN/ECE Rec 20)
const DEFAULT_VAT_CATEGORY = "S"; // standard rate

export function computeTotals(input: { lines: InvoiceLineInput[] }): ComputedTotals {
  const lines: ComputedLine[] = input.lines.map((line, index) => {
    assertIntegerCents(line.netPriceCents, `lines[${index}].netPriceCents`);
    const lineExtensionCents = Math.round(line.quantity * line.netPriceCents);
    return {
      id: line.id ?? String(index + 1),
      name: line.name,
      quantity: line.quantity,
      unitCode: line.unitCode ?? DEFAULT_UNIT_CODE,
      netPriceCents: line.netPriceCents,
      vatRate: line.vatRate,
      vatCategory: line.vatCategory ?? DEFAULT_VAT_CATEGORY,
      lineExtensionCents,
    };
  });

  // Group lines into tax subtotals by (category, rate).
  const groups = new Map<string, TaxSubtotal>();
  for (const line of lines) {
    const key = `${line.vatCategory}:${line.vatRate}`;
    const existing = groups.get(key);
    if (existing) {
      existing.taxableCents += line.lineExtensionCents;
    } else {
      groups.set(key, {
        category: line.vatCategory,
        rate: line.vatRate,
        taxableCents: line.lineExtensionCents,
        taxCents: 0,
      });
    }
  }

  const subtotals = [...groups.values()];
  for (const subtotal of subtotals) {
    subtotal.taxCents = Math.round((subtotal.taxableCents * subtotal.rate) / 100);
  }

  const lineExtensionCents = lines.reduce((sum, l) => sum + l.lineExtensionCents, 0);
  const taxExclusiveCents = lineExtensionCents;
  const taxTotalCents = subtotals.reduce((sum, s) => sum + s.taxCents, 0);
  const taxInclusiveCents = taxExclusiveCents + taxTotalCents;
  const payableCents = taxInclusiveCents;

  return {
    lines,
    subtotals,
    lineExtensionCents,
    taxExclusiveCents,
    taxTotalCents,
    taxInclusiveCents,
    payableCents,
  };
}
