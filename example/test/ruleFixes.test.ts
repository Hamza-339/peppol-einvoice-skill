import { describe, it, expect } from "vitest";
import { applyCuratedFixes, RULE_FIXES } from "../src/ruleFixes";
import type { Finding } from "../src/index";

describe("applyCuratedFixes (curated Rule ID -> plain-English fix catalogue)", () => {
  it("attaches the curated fix to a finding whose id is in the catalogue", () => {
    const findings: Finding[] = [{ id: "BR-CO-16", status: "fail", message: "amount due is wrong" }];

    const [result] = applyCuratedFixes(findings);

    expect(result!.fix).toBe(RULE_FIXES["BR-CO-16"]);
  });

  it("leaves a finding with no catalogue entry unchanged", () => {
    expect(RULE_FIXES["BR-CO-25"]).toBeUndefined();
    const findings: Finding[] = [{ id: "BR-CO-25", status: "fail", message: "some uncatalogued rule failed" }];

    const [result] = applyCuratedFixes(findings);

    expect(result!.fix).toBeUndefined();
  });

  it("does not overwrite a fix a finding already carries", () => {
    const findings: Finding[] = [
      { id: "BR-CO-16", status: "fail", message: "amount due is wrong", fix: "a pre-existing fix" },
    ];

    const [result] = applyCuratedFixes(findings);

    expect(result!.fix).toBe("a pre-existing fix");
  });
});
