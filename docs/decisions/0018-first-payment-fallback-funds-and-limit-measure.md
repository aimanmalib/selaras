# 0018 First payment with route fallback, a funds check, a limit measurement and a CELO → USD₮ swap, all dry first

Date: 5 December 2026. Status: accepted.

## Context

The first mainnet payment has to land on a buy route that is up. During the sandbox work the gateway answered
`503 upstream_exhausted` with `paymentSettled: false` many times in a row, so a single fixed route can leave the entry
with no paid read. The agent EOA holds nothing until the event faucet is claimed, and the track's spending-rule proof
must be a refusal Agent Vault itself sends, never one from our own code (red-team note R5). The faucet pays CELO as well as
USD₮; reads are priced in USD₮.

## Decision

- `config/sumber.json` `bayaran_pertama.urutan` lists the routes for the first payment, in order: Instagram posts v1,
  `instagram.profile`, `tiktok.profile`, `x.posts.search`. The order is config, not code; the check refuses unknown ids,
  the limit-test route and repeats.
- `src/bayar/sandaran.ts` moves to the next route only after a 503 with `paymentSettled: false`, or when the live
  catalogue (`GET /v1/catalog`, `capabilities[].available`) says `false`. Anything else ends the chain: a payment, a
  card refusal, a budget stop, a 500, a settled or unknown 503. Each attempt is one ledger line with its code and no
  hash. Wallet A answers never fall back, because the proxy does not tell us whether the seller was paid.
- `src/bayar/dana.ts` reads USD₮ and CELO for wallet B (and wallet A once its address is in config) over the public
  RPC. When no wallet holds the cheapest route price, the run stops with a message naming the faucet task and the
  owner note `selaras dana ya`, and makes no attempt.
- `src/bayar/ukur-had.ts` sends one wallet-A payment for the route kept above the per-payment rule straight to the
  proxy, without our budget guard in the path, and stores the proxy's answer as received in `docs/proof/had/`. Only an
  Agent Vault card-control code is marked proof; a payment, an approval request or another error is kept but marked
  not proof. Only a proof record adds the `ditolak-had` ledger line the proof page counts.
- `src/rantaian/tukar.ts` plans a CELO → USD₮ swap on Uniswap v3 (`config/tukar.json`: router, quoter, fee tiers,
  amount, 1 % slippage). The router and the quoter were checked on chain on 5 December 2026: both report the factory in
  config. Mento was checked first and has no CELO or USD₮ pool. The send goes through the wallet built in
  `src/rantaian/klien.ts`, so the attribution tag and the live switch apply.
- `bayar-pertama`, `ukur-had` and `tukar` are dry unless `SELARAS_HIDUP=1` and `--kering` is absent. Dry runs read only
  the catalogue, the free 402 quotes and the chain.

## Consequences

- Measured dry, 5 December 2026: all four routes `available: true`; `x.posts.search` quoted 0.00392; the limit-test
  route quoted 0.007 against a 0.006 per-payment rule; 0.25 CELO quoted at 0.0123 USD₮ (fee tier 500). The agent EOA
  holds 0 USD₮ and 0 CELO and its nonce is still 0.
- Roll back: remove `bayaran_pertama` from `config/sumber.json` and the first payment cannot start; the scheduled run
  is unchanged.
