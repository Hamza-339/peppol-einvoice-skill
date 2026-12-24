# Rule-fix catalogue

A curated lookup from an official Peppol Rule ID to a plain-English fix,
applied to official-validator findings in `validate()` (`example/src/ruleFixes.ts`,
wired in `example/src/validate.ts`). The table is deliberately small and
expected to grow as real failures are observed — an unmapped Rule ID is not
a gap to close before shipping (`docs/adr/0005-curated-rule-fixes-with-fallback.md`).

When a Rule ID has no entry here, the finding falls back to the raw message
the validator gave — its Rule ID is always shown either way, mapped or not
(`docs/reference/validation-report.md`).

`example/src/ruleFixes.ts` is the source of truth for the exact current
entries; this is a readable summary of it.

Each entry below has been confirmed against the real `phelger/phorm` validator
(`example/test/officialValidate.integration.test.ts`, Docker-gated): a
deliberately broken document triggers exactly that Rule ID, and the fix text
matches the engine's own `errorText`.

| Rule ID | Fix |
|---|---|
| `BR-CO-10` | The invoice's total line extension amount (BT-106) must equal the sum of all line net amounts (BT-131). Recheck each line's quantity × net price and re-sum them. |
| `BR-CO-13` | The tax-exclusive amount (BT-109) must equal the sum of all line net amounts (BT-131) minus allowances (BT-107) plus charges (BT-108). |
| `BR-CO-15` | The tax-inclusive amount (BT-112) must equal the tax-exclusive amount (BT-109) plus the total VAT amount (BT-110). |
| `BR-CO-16` | The amount due for payment (BT-115) must equal the tax-inclusive amount (BT-112) minus any prepaid amount (BT-113) plus rounding (BT-114). |
| `BR-CO-17` | For each VAT category, the category's tax amount (BT-117) must equal its taxable amount (BT-116) multiplied by its rate (BT-119) divided by 100, rounded to two decimals. |
| `PEPPOL-EN16931-R003` | Set a Buyer Reference or a Purchase Order reference — Peppol BIS Billing 3.0 requires one of the two to be present. |
| `PEPPOL-COMMON-R041` | An EndpointID using scheme 0192 is read as a Norwegian organization number and must be a 9-digit value with a correct MOD-11 checksum. |
| `PEPPOL-COMMON-R043` | An EndpointID using scheme 0208 is read as a Belgian enterprise number and must be a 10-digit value whose last two digits are the correct MOD-97 check digits of the first eight (the same algorithm as a Belgian VAT number, without the "BE" prefix). |

## Adding an entry

Add a Rule ID only once it's been observed firing against a real document
(e.g. via `example/test/officialValidate.integration.test.ts` or a failure
report) — never speculatively invent a fix for a Rule ID that hasn't
actually been seen, per ADR-0005.
