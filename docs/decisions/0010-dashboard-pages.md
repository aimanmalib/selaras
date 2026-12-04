# 0010: Dashboard pages read the ledger directly; proof rows need real evidence

Date: 2026-12-04. Status: accepted.

## Context
The dashboard needs a ledger view, one page per job, a proof table for the track rules, a "try it" page and the owner's
approval link (PRD 5.6, with R8 folding the limits page into the proof page). The ledger is only a few lines today, all
of them testnet errors, and most proof does not exist yet.

## Decision
- Pages read the ledger files (one JSON line per entry) on each request (`src/web/papan-data.ts`). No database, no cache: the ledger is small and
  append-only. The public view drops caption fields for any site not listed in `config/web.json` `papan.kapsyen_awam`.
- When the ledger is empty the pages show `config/lejar-contoh.json` under a visible "sample rows" note, and
  `/lejar.json` says `"contoh": true`. Once one real line exists the sample is never shown again.
- The three numbers count only non-testnet lines: payments with a hash, verified changes, limit refusals.
- `/bukti` rows come from `config/bukti.json`. A row says "Recorded" only when its evidence exists: a non-empty proof
  file in the repo, a mainnet ledger line of the named type, or the attribution tag in `config/rantaian.json`. Rows a
  judge checks by eye (public repo, commit history) say "Check the link". Everything else says "Not yet".
- `/lulus/<token>` is `noindex` (meta tag, `X-Robots-Tag`, robots.txt) and sends no referrer. Approvals are written to
  `state/kelulusan/`, a folder mounted read-write, because the store replaces its file atomically and a single-file
  bind mount would keep the old inode.
- `/cuba` is a frame only: the live run button waits for the vault account (P6b). The page says so.
- Explorer links per network come from `config/web.json` `papan.peneroka`; a hash on an unknown network gets no link.

## Undo
Remove `daftarPapan` from `src/web/pelayan.ts`; the home page and the demo shop do not depend on these routes.
