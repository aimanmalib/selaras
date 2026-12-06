# 0024: The sandbox smoke read follows the live catalogue

Date: 2026-12-06 · Status: accepted

## Context

`read-test --sandbox --smoke` paid for one cheap read on Celo Sepolia to prove the payment path end to end
(decision 0006). Its route, `x.posts.search`, was later marked `available: false` in the buy catalogue, and the
gateway now answers 404 for it. The smoke test called it anyway and stopped with "expected a 402 quote, got HTTP 404",
which said nothing about why.

## Decision

- `config/sumber.json` `uji_sandbox` now names `tiktok.profile` (0.005, sandbox network `celo-sepolia`, public
  username `tiktok`). It is a source the config already prices, from a different provider than the Instagram routes.
- Before paying, the smoke test reads the catalogue URL from `bayaran_pertama.katalog`. A route marked
  `available: false` is not called, writes no ledger line and prints `kod: available_false`. An unreadable catalogue
  blocks nothing, the same rule as the first-payment fallback (decision 0018).

## Result

First sandbox read with a hash, 6 December 2026: wallet B paid 0.005 test USDC; the transaction succeeded on
Celo Sepolia, sent by the x402 facilitator. Sandbox rows stay out of every public figure.

## Rollback

Point `uji_sandbox` back at another catalogue route; the catalogue check needs no change.
