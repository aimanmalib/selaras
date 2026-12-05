# Contributing to Selaras

Thank you for taking the time to look. Selaras is a hackathon entry for **Agents Open for Business** (Loops House × Celo), so the
code is small and changes are reviewed by one person.

## Before you open a pull request

1. Use Node 22 (`.nvmrc`) and install with `npm ci`.
2. Run `npm run check` (lint, type check and unit tests). All three must pass.
3. Keep values people may want to change in `config/*.json`, and user-facing text in both `locales/en.json` and `locales/ms.json`
   with the same keys.
4. Keep files under `src/` below 800 lines.
5. Never commit secrets. Keys live outside the repository and are read from the environment at run time.

## What we will not merge

- Code that lets the agent read a credential field, run scripts on a page, read the clipboard or take a screenshot after Agent Vault
  has filled a login. The blind driver tests refuse these on purpose.
- Any change that sends a mainnet transaction without the attribution tag in `config/rantaian.json`.

## Reporting a problem

Open an issue with the steps to reproduce it. For a security problem, see [SECURITY.md](SECURITY.md) instead.
