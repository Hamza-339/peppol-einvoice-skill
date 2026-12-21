# peppol-einvoice-skill

## Agent skills

### Issue tracker

Issues are tracked as GitHub Issues in `Hamza-339/peppol-einvoice-skill`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Implementation

The skill's code and tests live in `example/` (TypeScript, Vitest). From there, `npm run check` runs typecheck + lint + tests; CI runs the same on every PR. Review-time coding standards are in `CODING_STANDARDS.md`.
