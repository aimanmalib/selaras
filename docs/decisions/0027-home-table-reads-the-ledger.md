# 0027: The home-page run table reads the ledger

Date: 2026-12-06

## Context

The home page showed a fixed four-row table, including a "Limit hit" stamp for a deeper read, built from config amounts. The
only limit test so far was paid, not refused, so the stamp claimed something that never happened. The USD 0.007 limit-test
payment was also missing from `/lejar`, because `ukur-had` only wrote a ledger line for a refusal. T6 (the public X post) had no
way to count as recorded.

## Decision

- The table lists real mainnet ledger lines of the kinds in `config/web.json` `papan.utama.jenis`, newest first, at most
  `papan.utama.maks`. Sandbox and sample lines never show. A payment links to Celoscan. "Limit hit" appears only for a
  `ditolak-had` line, which only Agent Vault's own refusal writes. The hero animation shows its "limit" row on the same rule.
- `ukur-had` writes a `bayar` line when Agent Vault lets the test payment through, and `ukur-had --lejar <file>` records that
  line for a measurement taken earlier. Both skip a line whose hash or proof file is already in the ledger.
- `config/bukti.json` gains the condition `{ "luar": true }`: a row is recorded only when its link is an https URL. T6 uses it
  with the X post link.
- The `no_account` error code has its own sentence in both languages.

## Rollback

Revert this commit; the ledger line written for the 0.007 payment stays in the host ledger and still shows on `/lejar`.
