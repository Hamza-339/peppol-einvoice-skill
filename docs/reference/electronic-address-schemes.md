# Electronic address scheme (EAS) reference

`electronicAddress.scheme` (serialized as `cbc:EndpointID`'s `schemeID`
attribute, BT-34/BT-49) is a code from Peppol's EAS code list — an
ISO 6523 identification scheme, not a free-form value. Each code means a
*specific* national identifier type; it is not interchangeable with another
code just because both parties are in the EU.

This is a short, curated subset, cross-checked against the official list at
<https://docs.peppol.eu/poacc/billing/3.0/codelist/eas/> — never guess a
code or its meaning from a pattern (e.g. "it's probably one more than
0192"). If the code you need isn't below, look it up on that page rather
than inventing it.

## `0192` is Norway only

`0192` ("Organisasjonsnummer") identifies a **Norwegian** organization
number specifically, and is the scheme that `PEPPOL-COMMON-R041` format-
checks (9 digits, MOD-11 checksum). It is a common copy-paste mistake to
reuse `0192` as a generic "electronic address" placeholder for a party in
any country — don't. Pick the scheme that actually matches the party's
country from the table below (or the official list).

## Codes

| Code | Meaning | Country | Curated format-check rule |
|---|---|---|---|
| `0192` | Organisasjonsnummer | Norway | `PEPPOL-COMMON-R041` — 9 digits, MOD-11 |
| `0208` | Numéro d'entreprise / ondernemingsnummer / Unternehmensnummer | Belgium | `PEPPOL-COMMON-R043` — 10 digits, MOD-97 |
| `0007` | Organisationsnummer (Swedish legal entities) | Sweden | `PEPPOL-COMMON-R049` |
| `0096` | The Danish Business Authority — P-number (DK:P) | Denmark | `PEPPOL-COMMON-R052` |
| `0184` | The Danish Business Authority — CVR-number (DK:CVR) | Denmark | `PEPPOL-COMMON-R042` |
| `0198` | The Danish Business Authority — SE-number (DK:SE) | Denmark | `PEPPOL-COMMON-R053` |
| `0088` | Global Location Number (GLN) | — (GS1, not country-specific) | `PEPPOL-COMMON-R040` |
| `0151` | Australian Business Number (ABN) Scheme | Australia | `PEPPOL-COMMON-R050` |
| `0199` | Legal Entity Identifier (LEI) | — (global, not country-specific) | none curated |
| `0106` | Association of Chambers of Commerce and Industry in the Netherlands | Netherlands | none curated |
| `0210` | CODICE FISCALE | Italy | none curated |
| `0211` | PARTITA IVA | Italy | none curated |
| `9925` | Belgium VAT number | Belgium | none curated |
| `9930` | Germany VAT number | Germany | none curated |
| `9944` | Netherlands VAT number | Netherlands | none curated |
| `9957` | French VAT number | France | none curated |

"Curated format-check rule" links to `docs/reference/rule-fixes.md` entries
confirmed against the real engine; "none curated" only means no fix is
catalogued yet, not that the scheme is uncheckable — an unmapped Rule ID
still surfaces with its raw message (ADR-0005).

## Adding a code

Only add a code once its meaning has been confirmed directly against the
official list linked above — never from memory or by pattern-matching
nearby codes, per the same discipline as `docs/reference/rule-fixes.md`.
