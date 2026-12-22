# peppol-einvoice-skill

An agent skill for EU e-invoice (Peppol) builder for Node.js — see `CLAUDE.md` for how this repo is organized.

## Development setup

Run once per clone, to enable the repo's git hooks (currently: blocking direct commits to `main` — this repo's workflow is feature-branch + PR):

```sh
git config core.hooksPath .githooks
```
