# 0019 The try-it run is a polled job on a switchable vault driver

Date: 5 December 2026. Status: accepted.

## Context

Judges press the run button on `/cuba`. The page sits behind Cloudflare, so a long request or a stream is a risk, and
the vault step has to work on every press (red-team note R4). The Agent Vault account is not connected yet, so the real
driver cannot run there today. A fresh paid read costs money, so it may only happen while a daily budget lasts. The
notice text has to come from the paid read by a fixed template, with no model (R6). Until Agent Vault itself has refused
a payment, the spending-rule step must not claim that it has (R5).

## Decision

- `POST /cuba` creates a job in memory and answers at once: 202 JSON for the page script, 303 back to the page without
  scripts. The page polls `GET /cuba/kerja/<id>` every `tinjau_saat` (2 s). A run ends within `had_masa_saat` (at most
  60 s, enforced by the config check) and any open steps are marked as not finished in time.
- Steps: price check, payment, proposal, sign-in through the vault, public check, spending rule test. A step holds a text
  key and values, so the English and Malay pages read the same job.
- The driver comes from `config/cuba.json` `pemandu` or `SELARAS_CUBA_PEMANDU`: `palsu` (the fake vault over a copy of the
  demo shop admin, with synthetic credentials made for each run) or `agentvault` (the adapter from decision 0017, with the
  check read from the demo shop's public settings API). The page labels the fake driver in both languages.
- A fresh paid read happens only when a paid-read function is wired (P6b-b) and `bajet_baca_sehari` has room. The default
  budget is 0. Otherwise the step shows the newest mainnet `bayar` line from the ledger with its explorer link, or
  "No paid read yet". Testnet lines are never shown as a paid read.
- The spending rule step reads "configured rule, not yet enforced by Agent Vault" until the ledger has a `ditolak-had`
  line, which only Agent Vault's own refusal writes (decision 0018). After that it links to `/bukti#had`.
- `session_limit` and other vault codes are shown with the existing `peti.*` sentences ("try again in 60 seconds").
- Rate limit per visitor and the number of runs at once come from config. The job store and the daily spend are in
  memory: the web container is read-only and try-it runs do not write the ledger. A restart forgets old jobs and starts
  the day's spend again. With the default budget of 0 this changes nothing.

## Consequences

Switching to the real vault is a config or env change plus the Agent Vault key in the container (P6b-b). Before that
switch, a persistent spend counter is needed if the budget is raised above 0 and restarts are frequent.
Rollback: revert the commit. The old static `/cuba` page is the previous version of `src/web/paparan/cuba.eta`.
