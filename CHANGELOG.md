# Changelog

All notable changes to Selaras are listed here. Dates are UTC.

## 1.0.2 (2026-12-06)

### Added

- 2026-12-06: Agent Vault's own refusal is on record. A USD 0.019 payment above the per-payment cap came back HTTP 403
  `limit_reached`, and a payment to a seller outside the rule was held as 202 pending for the owner; the wallet balance
  is the same before and after (`docs/proof/had/`, ledger line `ditolak-had`).
- 2026-12-06: an 82-second demo video on the real records, `video/demo.mp4`, linked through jsDelivr at a pinned commit.
- 2026-12-06: README sections for the named user, the job and what it saves, and the four official judging criteria.
- 2026-12-06: a demo watch that runs one try-it run every two hours during judging and sends at most one warning a day.
- 2026-12-06: the home page has one filled action, "Try one run", and embeds the demo video with its own play button.
- 2026-12-06: `scripts/semak-akhir.mjs`, the final review: every public page in WebKit at iPhone 13 and 320 px, checked
  for HTTP status, sideways overflow, console errors and CSP violations.

### Fixed

- 2026-12-06: the home page "one run" table lists real mainnet ledger lines with Celoscan links; it showed config amounts
  and a "Limit hit" stamp that no Agent Vault refusal backed. The hero animation drops its "limit" row on the same rule.
- 2026-12-06: the USD 0.007 spending-limit test payment is now in the ledger; `ukur-had` writes a payment line when Agent
  Vault lets the test through.
- 2026-12-06: T6 links the public X post; README "What ran on Celo mainnet" lists the four transactions; the spending-rule
  text no longer claims a refusal; the `no_account` error has its own sentence; the try-it Proposal step no longer says
  "quoted from the post".
- 2026-12-06: the try-it page never shows the spending-limit test payment as the shop's paid read; that read was of
  another account.

## 1.0.1 (2026-12-06)

### Added

- 2026-12-06: an 80-second demo video, `video/demo.mp4` (also at https://youtu.be/NalK422cZbg, linked from the home page),
  built from screenshots of the live demo with captions and a narration in an AI clone of the builder's voice. It shows the
  try-it run before the live vault was switched on; no Agent Vault refusal is shown.
- 2026-12-06: first live Agent Vault session on the demo shop: signed in with vault tokens and saved the notice
  (`docs/proof/sesi/`), and five live try-it runs in a row through the real Agent Vault (`docs/proof/cuba/berturut.json`).
- 2026-12-06: on Celo mainnet, ERC-8004 agent #10279 registered from the agent wallet with the attribution tag, one CELO→USDT
  swap, one x402 paid read from the Agent Vault wallet, and one spending-limit test payment that Agent Vault did not refuse
  (`docs/proof/rantaian.json`, `docs/proof/had/`). `npm run verify` checks them on chain.
- 2026-12-06: the submission draft, `docs/submission.md`, for the demo-shop version.

### Changed

- 2026-12-06: the live demo runs the try-it page through the real Agent Vault; successful demo-shop sign-ins no longer count
  against the sign-in limit.
- 2026-12-06: the sandbox smoke read checks the buy catalogue first and uses a route that is still served.
- 2026-12-06: the README promises the shop notice only; the dated closure row was not built before code freeze.

### Fixed

- 2026-12-06: `docs/TEST-RESULTS.md` counted 0 mainnet payments because demo-shop rows were left out of every figure. A
  mainnet payment made for the demo shop now counts; demo-shop rows stay out of the saving figures (decision 0025).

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
