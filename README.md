# peppol-einvoice-skill

Available free on Agensi: https://www.agensi.io/skills/peppol-e-invoice-builder-for-node-js

An agent skill for EU e-invoice (Peppol) builder for Node.js — see `CLAUDE.md` for how this repo is organized.

## Development setup

Run once per clone, to enable the repo's git hooks (currently: blocking direct commits to `main` — this repo's workflow is feature-branch + PR):

```sh
git config core.hooksPath .githooks
```

## Packaging the skill standalone

This repo *is* the skill package — `SKILL.md`, `docs/`, `GLOSSARY.md`,
`CODING_STANDARDS.md`, and `example/` are the whole thing, and every link
between them is repo-root-relative. `npm run build:standalone` copies that
exact subset into `dist/standalone-skill/`, ready to drop into another
project (see `SKILL.md`'s "Installing this skill into another project").
