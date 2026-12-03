# 0006 Payments: one paid read, two wallets, one ledger line

Date: 3 December 2026. Status: accepted.

## Context

Selaras pays for each Instagram read over x402 on Celo. The plan fixes two wallets (A = the Agent Vault agent wallet,
paid through the proxy's `POST /v1/wallet/pay`; B = the agent's own EOA, paid through the official `buy` CLI), the
`av-dahulu` policy, deterministic idempotency keys and an append-only ledger. It leaves open how the code talks to the
CLI, where the limits live and what the guard may refuse.

## Decision

- `src/bayar/bayar.ts` does one paid read: pick the wallet, read the free 402 quote, run the budget guard, pay, and write
  exactly one ledger line (`bayar`, `menunggu-pemilik`, `ditolak-had`, `harga-berubah`, `ditolak-bajet` or `ralat`).
  Mainnet is refused before any network call while the attribution tag is missing; the sandbox (Celo Sepolia) is not.
- Wallet A sends the documented body (`card`, `url`, `method`, `body`, `maxAmount`, `idempotencyKey`) with the API key
  only in the `Authorization` header. A timeout counts as "outcome unknown, retry with the same key only".
- Wallet B runs `buy curl` with `--max-amount`, `--token`, and `X-8004-Agent-Id` once the agent is registered. The hash
  comes from the route answer's `transaction` field; the CLI's JSON error on stderr and the gateway's error body are kept
  by name. `buy account cap` sets the CLI's own daily ceiling from the same config value.
- The code's guard refuses a quote above the source's `harga_maks` and wallet B past its daily spend. It never refuses a
  wallet A payment for being over a card limit: only Agent Vault may do that, so every `ditolak-had` line holds Agent
  Vault's own answer (the spending-rule test needs this).
- The 0.007 posts route is listed in `config/sumber.json` with `peranan: "ujian-had"`, the deeper read for that test.
- New values live in `config/bajet.json`: `dompet_b` (accounts, daily cap 0.10, token), `agent_vault` (proxy, path,
  timeout) and `lejar.folder`.
- The ledger is one file of JSON lines per UTC day. Before a line is written, a filter refuses credential field names, bearer
  values and the values of named secret environment variables, and names the field rather than printing the value.

## Measured

- 3 December 2026, 18:32 to 18:40 UTC, sandbox: five paid tries (Instagram posts twice, Instagram profile, X search
  twice) all came back HTTP 503 with `{"error":"upstream_exhausted","budgetId":"monid-account","paymentSettled":false}`:
  the gateway's own upstream account was out of budget, for every provider we tried. Nothing settled. The ledger kept
  each try as a `ralat` line with the gateway's code. The CLI asks for a wait of five minutes before paying the same
  request again, until the authorisation expires unused.
- Because of that, `config/sumber.json` also names `uji_sandbox`, a cheap route from another provider, and
  `selaras read-test --sandbox --smoke` pays it to prove the payment path when the Instagram provider is down.

## Fallback

If the CLI's output format changes, only `src/bayar/dompet-b.ts` reads it. If wallet payments turn out not to count
against the plan quota, `kuota_dompet_a.bayaran` in config is raised; no code changes.
