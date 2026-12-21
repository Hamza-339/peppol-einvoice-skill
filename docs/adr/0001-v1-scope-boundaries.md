# v1 scope: Peppol BIS Billing 3.0 Invoice and Credit Note only

v1 of this skill builds only the base, country-independent Peppol BIS Billing 3.0 profile (UBL 2.1 / EN 16931), and only the Invoice and Credit Note document types. It explicitly does **not** support CII syntax, Factur-X, XRechnung (Germany's CIUS), other country-specific CIUS extensions, or network transmission (AS4/Peppol sending) — those are all reasonable next steps a reader might expect, but each adds a different, non-trivial surface (a different XML syntax, a different rule set, or a transport/infra concern) that would dilute a v1 aimed at getting the core JSON→UBL→validate loop right first.

Two further boundaries, same reasoning: v1 builds and validates exactly **one document per invocation** (no batch array input — straightforward to add later, not worth the input-shape complexity now), and v1 is **single-currency only** (no separate tax accounting currency / BT-6 dual-currency support).

Finally, "no real VAT numbers" is a **policy on this repo's own example and test data**, not a runtime feature. The skill does not attempt to detect or reject real-looking VAT numbers at runtime — a reliable "is this VAT number real" check doesn't exist (valid synthetic numbers are indistinguishable from real ones by construction), so this is enforced by discipline in what we write as examples, not by code.
