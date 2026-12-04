# 0012: Self Agent ID gate on the check endpoint

Date: 2026-12-04 · Status: accepted

## Context

Selaras enters a second track, Self Agent ID. Every answer Selaras gives costs a paid x402 read on Celo, so an open
endpoint lets any script drain the budget. The track asks for services that treat agents differently when a real,
unique person stands behind them.

## Decision

- `POST /api/agen/semak` (body `{"laman": "<site id>"}`) answers another agent's question "is this shop's site in
  step with its Instagram?". It answers only agents whose request is signed with a Self Agent ID key and passes
  `SelfAgentVerifier` (age 18+, OFAC, fresh proof, replay protection). The check runs on the exact raw body bytes, so
  the route keeps the body as a buffer instead of parsing JSON.
- No proof or an invalid proof gets 403 before any payment. A verifier or chain error gets 503 (fail closed).
- Daily answers are capped per human, keyed by a SHA-256 of the Self nullifier and shared by all of that person's
  agents (`state/identiti/kuota.json`, temp file then rename). Over the cap gets 429.
- `sybil_had` is 10. The SDK default of 1 refuses a person's second agent, and 0 turns the nullifier into 0n, which
  would merge every human into one quota. The config loader refuses both.
- Verified outcomes write one ledger line of type `ejen-luar` with the agent id, the outcome and the hashed nullifier.
  The raw nullifier is never stored.
- All values (switch, network, age, OFAC, sybil limit, quota, allowed sites) live in `config/identiti.json`. It ships
  with `hidup: false`, and the endpoint answers 404 until it is switched on.
- Selaras is not an x402 seller here: no new PayTo address and no self-trading. The answer reuses the existing paid
  read and budget guard. Until the mainnet payment path exists, a verified agent gets 503 and nothing is paid.

## Library and licence

`@selfxyz/agent-sdk` 0.3.1 is pinned exactly in `package.json` and `package-lock.json` and is not vendored. Its
licence is BUSL-1.1 with an Additional Use Grant for "development, testing, and deployment on networks approved by
Social Connect Labs". Its Change Date is 2029-06-11, after which it becomes Apache-2.0. We only call its public API
(the verifier and request signing). The gate and the quota are our own code.

## Left for the live step

The web container mounts the ledger read-only. Before the switch is turned on, the deploy must give the container a
writable `state/identiti` and a writable path for `ejen-luar` lines, and the paid check must be wired to the mainnet
payment path.

## Rollback

Set `hidup` to false in `config/identiti.json` and redeploy. The route then answers 404.
