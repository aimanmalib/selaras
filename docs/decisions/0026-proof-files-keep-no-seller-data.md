# 0026: Proof files keep no seller data

Date: 2026-12-06

## Context

The spending-limit tool (`ukur-had`, decision 0018) wrote the Agent Vault proxy's answer to `docs/proof/had/` exactly as it
arrived. When the payment went through, that answer carried the seller's data: about 270 KB of another account's Instagram
posts, captions and image links included, in a public repo. The test also read the `celo` account, which is not ours.

## Decision

- A paid answer is stored as payment fields only (`outcome`, `txHash`, `amount`, `capability`) plus the sha256 of the raw
  body. `badan_mentah` is `null` for paid answers.
- Refusals, approval requests and errors carry no third-party data and are still stored raw, because the track asks for
  Agent Vault's own refusal body.
- The existing record `2026-12-06T09-22-55-881Z.json` was rewritten to that shape. Its sha256 was computed from the original
  body before the rewrite; the transaction hash is unchanged and still checked on chain by `npm run verify`.
- The spending-limit source reads the studio's own Instagram account (`sasateguhofficial`) from `config/sumber.json`.
- A test fails if any JSON under `docs/proof/` holds a caption or an Instagram/Facebook image link.

Git history is not rewritten: the old body stays in past commits, and the HEAD files no longer publish it.

## Rollback

Revert the commit; the tool would again store paid bodies raw.
