# 0013: Registering the Selaras agent with Self Agent ID

Date: 2026-12-04 · Status: accepted

## Context

The gate from decision 0012 needs one real Self Agent ID on Celo mainnet before the live proof runs. A person has to
scan a passport in the Self app, which only the owner can do. The machine prepares everything around that scan.

## Decision

- The session is made with the SDK's own CLI (`self-agent register init`) in `wallet-free` mode on `--network mainnet`.
  The CLI defaults to testnet, so the flag is always explicit. Wallet-free mode needs no gas and no signature from any
  wallet we hold, so registration spends nothing.
- The session asks for `--minimum-age 18` and `--ofac`. Both must be present: `config/identiti.json` sets `umur_min`
  18 and `ofac` true, and `SelfAgentVerifier` refuses an agent whose proof lacks a disclosure the config requires.
- The CLI's default session lifetime is 30 minutes. The session is created with `--ttl-minutes` reaching the owner's
  deadline instead, so one QR stays valid for the whole window and nobody has to chase a fresh code. If a session still
  expires, a waiter keeps the old session file and makes a new one.
- The QR image is the PNG that Self's handoff URL serves, put on a white background with a quiet zone so it scans in
  dark-mode viewers. It holds only the agent's public address, the requested disclosures and the agent's signed
  challenge.
- A cron waiter outside the repo checks the chain every five minutes with `register wait`. Once the agent is verified,
  it exports the key straight to a file with mode 0600 (`--out-key`, never `--print-private-key`), records the agent id
  and address, removes its own cron line and sends one notice.
- The session file and the exported key live in the host's config folder, never in the repo, the ledger or a log.

## Consequences

The live proof (three runs: verified, unverified, over quota) can start as soon as the key file exists and the mainnet
payment path is wired. If the owner does not scan by the deadline, the second track is not entered and nothing else
changes.
