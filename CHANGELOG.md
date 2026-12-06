# Changelog

All notable changes to Selaras are listed here. Dates are UTC.

## Unreleased

### Added

- 2026-12-06: an 80-second demo video, `video/demo.mp4`, built from screenshots of the live demo with captions and a
  narration in an AI clone of the builder's voice. It shows the labelled stand-in vault run only; no Agent Vault refusal
  or live vault session is shown yet. The source is `video/index.tmpl`, `video/filem.json` and `video/skrip.json`.

### Changed

- 2026-12-06: the live demo at https://selaras.sasateguh.com now runs 1.0.0 with the later README fixes: the logo and
  favicon load, `/lejar` opens on mainnet rows, `/cuba` takes a run with the fake vault driver, and the home page shows
  the T1 to T6 proof strip.

## 1.0.0 (2026-12-05)

### Added

- 2026-12-05: final README in English and Malay: evidence table for T1 to T6 (rows without proof say "Not yet recorded"), what
  Agent Vault does here, why not an API key, why buy, what ran on Celo mainnet, and a judge path with what you should see.
- 2026-12-05: `docs/judge-path.md` and `docs/TEST-RESULTS.md`, the second generated from the ledger by
  `node dist/cli.js test-results` (three figures for the saving; "Not yet measured" without ledger data).
- 2026-12-05: `demo/run.sh`: the dashboard and the demo shop in one Docker command, with the fake vault driver and no keys.
- 2026-12-05: contributing guide, code of conduct, security policy, issue and pull request templates.

## Before 1.0.0

### Added

- 2026-12-02: project skeleton. TypeScript (strict) on Node 22, ESLint, Vitest, GitHub Actions CI.
- 2026-12-02: editable values in `config/*.json` (chain, spending limits, sources, model, schedule, demo site) with checks.
- 2026-12-02: English and Malay text files with a test that keeps their keys in step.
- 2026-12-02: a guard that refuses any mainnet transaction until the attribution tag is in `config/rantaian.json`.
- 2026-12-02: README, Malay README, MIT licence, AI usage statement, first decision record.
- 2026-12-03: blind Agent Vault driver with named error codes, a fake vault for tests, the sample-site adapter (dry run and
  write) and a "no secrets" scan (decision 0004).
- 2026-12-03: chain code with no transactions sent yet: one tagged signing client, ERC-8004 registration that reads the id
  from the `Registered` event, the `/agent.json` registration file, work receipts for verified work on a real site only,
  and `npm run verify` over several public nodes (decision 0005).
- 2026-12-03: payments: the 402 quote reader, deterministic idempotency keys, wallet A through the Agent Vault proxy,
  wallet B through the `buy` CLI, the `av-dahulu` wallet policy with a budget guard, the append-only ledger with a
  credential filter, and `selaras read-test --sandbox` for one test-funds read (decision 0006).
- 2026-12-04: the run pipeline (steps 0–10) with owner approval links, a stop switch and crash-safe intents for
  payments and site writes, a model extractor checked by code, and roll-back (decision 0007).
- 2026-12-04: one guarded way to open the agent key for mainnet signing: refused during a dry run, on mainnet only with
  `SELARAS_HIDUP=1`, and never outside the temp folder under tests; the key-from-environment loader is removed (decision 0014).
- 2026-12-04: wallet B keeps mainnet and sandbox in separate buy folders set from `config/bajet.json`; mainnet buy calls
  need the live switch, and a guarded `buy-import` command hands the agent key to buy on stdin (decision 0014).

### Fixed

- 2026-12-04: the automatic roll-back now passes the stop switch and writes an intent like any other site write; a failed
  roll-back is logged as an error and reported truthfully, and a save with an unknown outcome is no longer reported as
  "nothing changed". Approval edits that empty either language are refused.
- 2026-12-04: web app. Dashboard shell at `/` (English) and `/ms` (Malay) with the live demo shop in a phone frame and the
  Agent Vault spending rules; demo shop "Warung Contoh" at `/contoh` with a sign-in, a tabbed settings form and a public
  settings API; Playwright E2E in CI (decision 0008).
