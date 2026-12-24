import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    out.push(...(statSync(full).isDirectory() ? listFiles(full) : [full]));
  }
  return out;
}

/** Markdown link targets: [text](target). Skips URLs and bare anchors. */
function markdownLinkTargets(text: string): string[] {
  const targets: string[] = [];
  for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    targets.push(m[1]!);
  }
  return targets;
}

/** Relative import/require specifiers in TS/JS source. */
function importSpecifiers(text: string): string[] {
  const specs: string[] = [];
  for (const m of text.matchAll(/\bfrom\s+["']([^"']+)["']/g)) specs.push(m[1]!);
  for (const m of text.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) specs.push(m[1]!);
  return specs.filter((s) => s.startsWith("."));
}

/** Backtick-wrapped mentions in prose that look like a repo-relative path, e.g. `src/foo.ts`. */
function backtickPathMentions(text: string): string[] {
  const mentions: string[] = [];
  for (const m of text.matchAll(/`([\w.-]+(?:\/[\w.-]+)*\.(?:ts|md|json|js))`/g)) {
    mentions.push(m[1]!);
  }
  return mentions;
}

/** `npm run <script>` mentions in prose — the script name, not the whole phrase. */
function npmRunMentions(text: string): string[] {
  const names: string[] = [];
  for (const m of text.matchAll(/\bnpm run ([\w:-]+)/g)) names.push(m[1]!);
  return names;
}

function isExternal(target: string): boolean {
  return /^(https?:|mailto:)/.test(target) || target.startsWith("#");
}

describe("standalone skill package", () => {
  const outDir = mkdtempSync(join(tmpdir(), "standalone-skill-"));

  it("builds without error", () => {
    execFileSync("node", [join(repoRoot, "scripts", "build-standalone-skill.mjs"), outDir]);
    expect(existsSync(join(outDir, "SKILL.md"))).toBe(true);
    expect(existsSync(join(outDir, "GLOSSARY.md"))).toBe(true);
    expect(existsSync(join(outDir, "CODING_STANDARDS.md"))).toBe(true);
    expect(existsSync(join(outDir, "docs", "adr"))).toBe(true);
    expect(existsSync(join(outDir, "docs", "reference"))).toBe(true);
    expect(existsSync(join(outDir, "docs", "phorm-integration.md"))).toBe(true);
    expect(existsSync(join(outDir, "example", "package.json"))).toBe(true);
    expect(existsSync(join(outDir, "example", "src", "index.ts"))).toBe(true);
    expect(existsSync(join(outDir, "example", "test"))).toBe(true);
  });

  it("has no link or path pointing outside the package folder", () => {
    const violations: string[] = [];
    const files = listFiles(outDir);

    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const fileDir = dirname(file);
      const isMarkdown = file.endsWith(".md");
      const isSource = file.endsWith(".ts") || file.endsWith(".js");

      const candidates: { target: string; base: string }[] = [];
      if (isMarkdown) {
        for (const target of markdownLinkTargets(text)) {
          if (!isExternal(target)) candidates.push({ target, base: fileDir });
        }
        for (const target of backtickPathMentions(text)) {
          // A bare filename (no "/") is a prose mention of a file that may
          // live anywhere in the package (e.g. `schema.ts`), not necessarily
          // at the package root — only check it escapes nothing and exists
          // somewhere inside.
          if (!target.includes("/")) {
            const foundElsewhere = files.some((f) => f.endsWith(target.replace(/\//g, "\\")));
            if (!foundElsewhere) {
              violations.push(
                `${relative(outDir, file)}: "${target}" does not exist anywhere in the package`,
              );
            }
            continue;
          }
          candidates.push({ target, base: outDir });
        }
      }
      if (isSource) {
        for (const target of importSpecifiers(text)) {
          candidates.push({ target, base: fileDir });
        }
      }

      for (const { target, base } of candidates) {
        const resolved = resolve(base, target);
        const withinPackage = !relative(outDir, resolved).startsWith("..");
        if (!withinPackage) {
          violations.push(`${relative(outDir, file)}: "${target}" resolves outside the package`);
          continue;
        }
        // A .ts import specifier may omit its extension (e.g. "../src/index").
        const existsAsIs = existsSync(resolved);
        const existsWithTsExt = existsSync(`${resolved}.ts`);
        if (!existsAsIs && !existsWithTsExt) {
          violations.push(`${relative(outDir, file)}: "${target}" does not exist in the package`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("has no `npm run <script>` mention pointing at a script the copied package doesn't have", () => {
    const scripts = Object.keys(
      (JSON.parse(readFileSync(join(outDir, "example", "package.json"), "utf8")) as { scripts?: Record<string, string> })
        .scripts ?? {},
    );
    const violations: string[] = [];

    for (const file of listFiles(outDir).filter((f) => f.endsWith(".md"))) {
      const text = readFileSync(file, "utf8");
      for (const script of npmRunMentions(text)) {
        if (!scripts.includes(script)) {
          violations.push(
            `${relative(outDir, file)}: "npm run ${script}" has no matching script in the copied example/package.json`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("installs and passes npm run check outside this repo", () => {
    expect(relative(repoRoot, outDir).startsWith("..")).toBe(true);
    const exampleDir = join(outDir, "example");
    // On Windows, npm is a .cmd shim that execFileSync can only launch via a shell.
    execFileSync("npm", ["install"], { cwd: exampleDir, stdio: "pipe", shell: true });
    execFileSync("npm", ["run", "check"], { cwd: exampleDir, stdio: "pipe", shell: true });
  }, 240_000);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });
});
