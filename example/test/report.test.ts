import { describe, it, expect } from "vitest";
import { renderMarkdown, type ValidationReport } from "../src/index";

describe("renderMarkdown (pure JSON -> Markdown rendering)", () => {
  it("renders a passing report with no findings section", () => {
    const report: ValidationReport = { verdict: "NOT_OFFICIALLY_VALIDATED", findings: [] };

    const md = renderMarkdown(report);

    expect(md).toContain("**Verdict:** NOT_OFFICIALLY_VALIDATED");
    expect(md).toContain("No findings.");
    expect(md).not.toContain("## Findings");
  });

  it("renders every finding with its ID and message", () => {
    const report: ValidationReport = {
      verdict: "FAIL",
      findings: [
        { id: "LOCAL-MISSING-INVOICE-NUMBER", status: "fail", message: "The invoice is missing its <cbc:ID>." },
        { id: "LOCAL-NO-LINES", status: "fail", message: "An invoice must have at least one line." },
      ],
    };

    const md = renderMarkdown(report);

    expect(md).toContain("**Verdict:** FAIL");
    expect(md).toContain("## Findings");
    expect(md).toContain("**LOCAL-MISSING-INVOICE-NUMBER** — The invoice is missing its <cbc:ID>.");
    expect(md).toContain("**LOCAL-NO-LINES** — An invoice must have at least one line.");
  });

  it("renders a curated fix when one is present on a finding", () => {
    const report: ValidationReport = {
      verdict: "FAIL",
      findings: [{ id: "BR-CO-10", status: "fail", message: "sums don't match", fix: "Recheck your totals." }],
    };

    const md = renderMarkdown(report);

    expect(md).toContain("Fix: Recheck your totals.");
  });
});
