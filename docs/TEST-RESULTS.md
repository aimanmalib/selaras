# Test results

Generated 2026-12-06 18:25 UTC by `node dist/cli.js test-results` from the ledger (`state/lejar/`) and the site adapter config.
Do not edit by hand: run the command again. Sandbox and testnet rows are left out of every figure; demo-shop rows are left
out of the saving figures and the real-site change count, but a mainnet payment made for the demo shop is still counted.

## Unit tests

305 passed, 0 failed, in 32 files (Vitest).

## Ledger

- x402 paid reads on Celo mainnet with a transaction hash: 2
- payments refused by the Agent Vault spending limit: 0
- verified changes on a real site: 0

Of the paid reads, 1 was a spending-limit test that Agent Vault let through. Their records (payment fields and a body
hash) are in `docs/proof/had/` and their hashes in `docs/proof/rantaian.json`, which `npm run verify` checks on chain.

## 1. From the Instagram post to the website

Not yet measured: no verified change on a real site in the ledger.

## 2. Steps a person no longer does by hand

6 steps for each change, counted from the adapter config the agent follows:

1. sign in to the admin (/admin/login)
2. open the tab that holds the field
3. type the notice in Malay
4. type the notice in English
5. save
6. check the public page (/api/tetapan)

## 3. Days the website missed an announced change

Not yet measured: no verified change on a real site in the ledger.
