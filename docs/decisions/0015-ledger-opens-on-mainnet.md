# 0015: The ledger page opens on mainnet lines; testnet runs sit behind a filter

Date: 2026-12-04. Status: accepted.

## Context
The public ledger held only Celo Sepolia practice runs, all of them errors from the sandbox seller (`upstream_exhausted`,
`http_503`). A judge opening `/lejar` saw a column of red error codes next to three zeros, which reads as a broken
product rather than as an honest empty ledger. Mainnet is the only network the event counts.

## Decision
- `/lejar` and `/ms/lejar` apply a network filter, default from `config/web.json` `papan.rangkaian_lalai` (`mainnet`).
  `?rangkaian=testnet` and `?rangkaian=semua` show the practice runs; the filter is a select next to the existing ones.
  A line is testnet when it carries `sandbox: true`, the same test the three numbers already use.
- With no mainnet line and no other filter, the page shows a designed empty state: "No mainnet activity yet", a link to
  `/bukti`, and a link to the testnet view.
- Error codes are never printed raw. `kunciKod` maps a code to `kod.<code>`, then to the Agent Vault text `peti.<code>`,
  then `kod.http` for any `http_<n>`, else `kod._lain`. All sentences live in `locales/en.json` and `locales/ms.json`.
- `/lejar.json` stays the full export (all networks unless `?rangkaian=` is given), so nothing is hidden from anyone who
  wants the raw lines.

## Consequences
The default view stays empty until the first mainnet line (P3b-b or P4b-b). Undo: set `rangkaian_lalai` to `semua`.
