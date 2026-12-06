# 0029: The hero's "Limit" stamp shows the amount Agent Vault refused

Date: 6 December 2026

## Context

The home-page ledger animation added a "Limit" row whenever the ledger held an Agent Vault refusal (decision 0027), but the row
showed the configured price of the `ujian-had` source, USD 0.007. That read was paid, so the stamp sat on a payment that went
through. The refusal Agent Vault actually returned was USD 0.019 (`limit_reached`, decision 0028).

## Decision

`larianUtama` returns `hadHarga`, the price on the latest real (non-sandbox) `ditolak-had` ledger line. The template adds the
stamped row only when `hadHarga` is set, and shows that amount. No refusal in the ledger means no stamp. Regression test in
`test/web-papan.test.ts` (fails on the old template with `0.007`).

## Undo

Restore the `adaHad` + `contoh.dalam` line in `src/web/paparan/utama.eta`.
