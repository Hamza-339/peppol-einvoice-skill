# Separate build/validate steps; JSON is the canonical report, Markdown is derived

Building a document (JSON → UBL XML) and validating it (UBL XML → report) are two separate scripts, not one fused operation. This lets an agent inspect or hand-edit the generated XML before validating, and lets validation be re-run on its own (e.g. after Docker becomes available) without rebuilding.

The Validation Report is emitted as structured JSON first — one `findings` entry per official Rule ID or Local Check ID, each with its own status and, where curated, a plain-English fix — with a Markdown rendering generated from that JSON for humans and agent chat. JSON stays the single source of truth so the two formats can't drift apart.

The report's Verdict is one of three states, never conflated: **PASS** only when the official Docker-based engine ran and every rule passed; **FAIL** if any Local Check failed or the official engine ran and found a failure (FAIL always wins, even if Docker didn't run); **NOT OFFICIALLY VALIDATED** when Local Checks all passed but Docker didn't run, so Peppol conformance is still unconfirmed. This exists because "looks structurally fine" and "is Peppol-conformant" are different claims, and silently reporting PASS for the former would be actively misleading.
