import { describe, it, expect } from "vitest";
import { RULE_FIXES } from "../src/ruleFixes";
import { RULE_FIX_CASES } from "./ruleFixCases";

/**
 * Guards ADR-0005's "only add an entry once it's been observed firing
 * against a real document" rule mechanically: every `RULE_FIXES` entry must
 * have a confirming case in `officialValidate.integration.test.ts` (the
 * Docker-gated suite that actually fires it against the real engine), so a
 * future entry can't be added from memory and skip that check. Docker-free:
 * this only checks a case *exists*, not that it still fires correctly —
 * that confirmation is the gated suite's job.
 */
describe("RULE_FIXES coverage (every curated entry has a confirming integration case)", () => {
  it("has a RULE_FIX_CASES entry for every RULE_FIXES id", () => {
    const uncovered = Object.keys(RULE_FIXES).filter((id) => !(id in RULE_FIX_CASES));

    expect(uncovered).toEqual([]);
  });
});
