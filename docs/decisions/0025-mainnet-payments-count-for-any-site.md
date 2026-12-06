# 0025: Mainnet payments count whichever site they were for

Date: 2026-12-06

## Context

`docs/TEST-RESULTS.md` left demo-shop rows out of every figure, including the payment count. The first mainnet x402 paid read
was made for the demo shop, so the file said "0 payments" while the README evidence table showed the transaction. A judge who
opens both sees a contradiction.

## Decision

- Payment and refusal counts take every ledger row that is not sandbox and is on Celo mainnet (`rangkaian` `celo`), whichever
  site it was for. The money moved on mainnet either way.
- The saving figures (post to website, days missed) and the real-site change count still leave demo-shop rows out (R10).
- The ledger line now reads "x402 paid reads". Spending-limit test payments are kept in `docs/proof/had/` and
  `docs/proof/rantaian.json`, not in the ledger, and the file says so.
- `config/jadual.json` `tamat` moves to 2026-12-22 so the recorded schedule covers the judging window. The value is
  informational only (validated, not acted on); the host cron line that starts the runs has its own date guard, set by the
  entry's house rules, and changing it is outside this repo.

## Undo

Revert this commit; `node dist/cli.js test-results` regenerates the file.
