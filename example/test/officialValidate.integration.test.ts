import { describe, it, expect } from "vitest";
import { build, buildCreditNote, validate } from "../src/index";
import { createDockerOfficialValidate, isDockerAvailable } from "../src/officialValidate";
import {
  BAD_INVOICE_XML,
  GOOD_INVOICE_XML,
  RULE_FIX_CASES,
  skillWorkedExampleInvoice,
  wellFormedCreditNote,
} from "./ruleFixCases";

const dockerAvailable = await isDockerAvailable();

describe.skipIf(!dockerAvailable)(
  "official validation via the real phorm container (gated on Docker)",
  () => {
    it(
      "yields PASS with no findings for a well-formed Invoice built via build()",
      async () => {
        const report = await validate(GOOD_INVOICE_XML, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("PASS");
        expect(report.findings).toEqual([]);
      },
      120_000,
    );

    it(
      "yields FAIL with the real official Rule ID when a required reference is missing",
      async () => {
        const report = await validate(BAD_INVOICE_XML, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("FAIL");
        expect(report.findings.map((f) => f.id)).toContain("PEPPOL-EN16931-R003");
      },
      120_000,
    );

    it(
      "yields PASS with no findings for a well-formed Credit Note built via buildCreditNote()",
      async () => {
        const xml = buildCreditNote(wellFormedCreditNote());
        const report = await validate(xml, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("PASS");
        expect(report.findings).toEqual([]);
      },
      120_000,
    );

    it(
      "yields PASS with no findings for SKILL.md's worked Belgian example",
      async () => {
        const xml = build(skillWorkedExampleInvoice());
        const report = await validate(xml, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("PASS");
        expect(report.findings).toEqual([]);
      },
      120_000,
    );

    it.each(Object.entries(RULE_FIX_CASES))(
      "fires %s against the real engine, with its curated fix attached",
      async (ruleId, xml) => {
        const report = await validate(xml, { officialValidate: createDockerOfficialValidate() });

        expect(report.verdict).toBe("FAIL");
        const finding = report.findings.find((f) => f.id === ruleId);
        expect(finding).toBeDefined();
        expect(finding?.fix).toBeDefined();
      },
      120_000,
    );
  },
);
