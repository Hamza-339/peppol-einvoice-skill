import type { Finding } from "./report";

/**
 * Curated plain-English fixes for common official Rule IDs (ADR-0005). Starts
 * small and is expected to grow as real failures are observed — an unmapped
 * Rule ID is not a gap to close before shipping, it falls back to the
 * validator's own message (see `applyCuratedFixes`). Only real, observed Rule
 * IDs belong here (`BR-*`, `PEPPOL-EN16931-R*`, `PEPPOL-COMMON-R*`) — never
 * invented ones.
 */
export const RULE_FIXES: Record<string, string> = {
  "BR-CO-10":
    "The invoice's total line extension amount (BT-106) must equal the sum of all line net amounts (BT-131). Recheck each line's quantity × net price and re-sum them.",
  "BR-CO-13":
    "The tax-exclusive amount (BT-109) must equal the sum of all line net amounts (BT-131) minus allowances (BT-107) plus charges (BT-108).",
  "BR-CO-15":
    "The tax-inclusive amount (BT-112) must equal the tax-exclusive amount (BT-109) plus the total VAT amount (BT-110).",
  "BR-CO-16":
    "The amount due for payment (BT-115) must equal the tax-inclusive amount (BT-112) minus any prepaid amount (BT-113) plus rounding (BT-114).",
  "BR-CO-17":
    "For each VAT category, the category's tax amount (BT-117) must equal its taxable amount (BT-116) multiplied by its rate (BT-119) divided by 100, rounded to two decimals.",
  "PEPPOL-EN16931-R003":
    "Set a Buyer Reference or a Purchase Order reference — Peppol BIS Billing 3.0 requires one of the two to be present.",
  "PEPPOL-COMMON-R041":
    "An EndpointID using scheme 0192 is read as a Norwegian organization number and must be a 9-digit value with a correct MOD-11 checksum.",
  "PEPPOL-COMMON-R043":
    "An EndpointID using scheme 0208 is read as a Belgian enterprise number and must be a 10-digit value whose last two digits are the correct MOD-97 check digits of the first eight (the same algorithm as a Belgian VAT number, without the \"BE\" prefix).",
};

/**
 * Attaches each finding's curated fix (ADR-0005) when its Rule ID is in
 * `RULE_FIXES` and it doesn't already carry one; every other finding passes
 * through unchanged. Pure — returns a new array, never mutates its input.
 */
export function applyCuratedFixes(findings: Finding[]): Finding[] {
  return findings.map((finding) => {
    if (finding.fix !== undefined) return finding;
    const fix = RULE_FIXES[finding.id];
    return fix === undefined ? finding : { ...finding, fix };
  });
}
