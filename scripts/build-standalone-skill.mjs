#!/usr/bin/env node
// Assembles a self-contained copy of the peppol-einvoice skill: SKILL.md,
// GLOSSARY.md, CODING_STANDARDS.md, docs/, and the full example/
// implementation + tests + package manifest. It mirrors each file's
// repo-relative path exactly, so every link/path already in those files
// (e.g. `docs/adr/...`, `example/src/...`, `GLOSSARY.md`) keeps resolving
// without rewriting. See SKILL.md's "Installing this skill into another
// project" for what a buyer does with the result.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(process.argv[2] ?? join(repoRoot, "dist", "standalone-skill"));

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

cpSync(join(repoRoot, "SKILL.md"), join(outDir, "SKILL.md"));
cpSync(join(repoRoot, "GLOSSARY.md"), join(outDir, "GLOSSARY.md"));
cpSync(join(repoRoot, "CODING_STANDARDS.md"), join(outDir, "CODING_STANDARDS.md"));
cpSync(join(repoRoot, "docs", "adr"), join(outDir, "docs", "adr"), { recursive: true });
cpSync(join(repoRoot, "docs", "reference"), join(outDir, "docs", "reference"), {
  recursive: true,
});
cpSync(
  join(repoRoot, "docs", "phorm-integration.md"),
  join(outDir, "docs", "phorm-integration.md"),
);

cpSync(join(repoRoot, "example", "src"), join(outDir, "example", "src"), { recursive: true });
cpSync(join(repoRoot, "example", "test"), join(outDir, "example", "test"), {
  recursive: true,
  // This test packages the skill itself; it has no meaning once copied out
  // of the dev repo (it shells out to scripts/ which isn't shipped).
  filter: (src) => !src.endsWith("standalonePackage.test.ts"),
});
cpSync(join(repoRoot, "example", "tsconfig.json"), join(outDir, "example", "tsconfig.json"));
cpSync(
  join(repoRoot, "example", "eslint.config.js"),
  join(outDir, "example", "eslint.config.js"),
);
cpSync(
  join(repoRoot, "example", "vitest.config.ts"),
  join(outDir, "example", "vitest.config.ts"),
);
cpSync(
  join(repoRoot, "example", "package-lock.json"),
  join(outDir, "example", "package-lock.json"),
);

const sourcePackageJson = JSON.parse(
  readFileSync(join(repoRoot, "example", "package.json"), "utf8"),
);
const { private: _private, ...rest } = sourcePackageJson;
const standalonePackageJson = {
  ...rest,
  name: "peppol-einvoice-skill",
  description:
    "Self-contained EU e-invoice (Peppol BIS Billing 3.0) builder: JSON in, UBL 2.1 XML + validation report out.",
};
writeFileSync(
  join(outDir, "example", "package.json"),
  JSON.stringify(standalonePackageJson, null, 2) + "\n",
);

console.log(`Built standalone skill folder at ${outDir}`);
