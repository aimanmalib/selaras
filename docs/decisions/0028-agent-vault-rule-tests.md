# 0028 Two Agent Vault rule tests: a seller hold and a per-payment refusal

Date: 6 Dec 2026

## Context

The track asks for a spending limit or rule in Agent Vault and for the demo to show what happens when the agent hits it.
The only earlier test (0.007 USD, decision 0018) was paid: the card shows a cap below one cent as "Up to $0.01". The Free plan
allows five wallet payments in 30 days. Two were already used, and one more is kept for a later read.

## Decision

- `config/sumber.json` holds two more test sources, each with a named role. `ujian-penjual` is a seller the owner has not
  approved (USD 0.003606, under the cap, so only the seller rule applies). `ujian-had-bayaran` is a read priced at USD 0.019,
  above the cap. Roles are data, and no normal run, price list or first-payment order reads a source that has one.
- `ukur-had --peranan <role>` sends exactly one `POST /v1/wallet/pay` for that source. It sends nothing when the quoted
  price does not fit the rule under test, and it never calls again with the same idempotency key.
- A `202 pending` answer from a rule test is proof too: Agent Vault held the payment and nothing was paid. Its record keeps the
  approval id and expiry, and the ledger gets a `menunggu-pemilik` line marked `ujian_had`. `limit_reached` stays
  `ditolak-had`.
- `approvalExpiresAt` arrives as epoch milliseconds, so the classifier now turns it into an ISO time (before this fix it
  was dropped).
- `/bukti` lists refusals and rule-test holds, newest first, with the price and a link to Agent Vault's answer on GitHub.
  `/cuba` step 6 shows the newest of the two, at its own price.
- `scripts/keadaan-dompet-a.mjs` writes the wallet's USDT balance and whether the token catalogue still lists the wallet,
  before and after the tests. It keeps no e-mail, handle or key.

## Result (6 Dec 2026, 19:05 UTC)

The seller test came back as HTTP 202 pending, so the payment was held. The per-payment test came back as HTTP 403
`limit_reached` (`limitReason: per_txn`). The wallet held 0.488 USDT before and after. The card stayed listed, so it was not
paused.

## Undo

Remove the two sources from `config/sumber.json`. The proof files and ledger lines stay as the record.
