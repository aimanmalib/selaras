# 0007 The run: steps 0–10, approvals, and the two exit doors

Date: 4 December 2026. Status: accepted.

## Context

The plan sets the run's steps (stop switch, paid read, new posts, model extraction checked by code, compare with the
site's public API, owner approval, write through the vault, outside check, one roll-back, receipt, owner notice). It
leaves open where each outside effect lives, how an intent is keyed, and how notes and approval links are stored.

## Decision

- `src/ejen/larian.ts` runs the steps with every outside effect passed in (paid read, model, public API, vault write,
  receipt, notices). Tests drive it over the fake vault; the host wiring comes with the real vault backend.
- Two exit doors, `selaras-bayar` and `selaras-ubah-laman` (`src/dasar/pintu.ts`). Each checks the owner's stop marker
  (`PERANAN_HENTI`, default in `config/saluran.json`) right before the outside call and writes an intent to
  `state/niat.json` first. The payment intent key is the payment's idempotency key. The write intent key is
  `ubah-<site>-notice-<value hash>-<job id>`, so one job never writes twice while a later job may write an earlier value
  again (needed by `undur`). An intent left "sending" by a crash is settled at the start of the next run by asking the
  outside: the ledger's payment line, or the hash of the public site value. Unconfirmed = held for checking, never resent.
- The automatic roll-back after a failed outside check (K15) is a write like any other: it goes through the
  `selaras-ubah-laman` door with its own intent key (`g<job id>`), so the stop switch can still halt it. The ledger gets a
  roll-back `ubah` line only when that save succeeded; otherwise a `ralat` line, and the owner is told the old text was
  not put back. A save whose outcome is unknown (timeout, error after the click) is never reported as "nothing changed".
- The model (`config/model.json`, Haiku class) reads one caption as tagged data and answers in a JSON schema. A counter in
  `state/` caps calls per UTC day. Its candidates pass `src/ekstrak/sahkan.ts`: the quote must be in the caption, the
  date a real day from today to 60 days ahead in shop time, the reason short and free of links and handles. Notice text
  comes from `locales/*.json` templates. The sample site never calls the model; its notice is built from the paid read
  (R6).
- Approval links carry a 32-byte token; only its SHA-256 is stored, it works once and expires after 72 hours. The owner
  may edit both texts up to 120 characters. The token is in the owner's message, never in the ledger.
- Messages to the owner go to `state/notis-keluar.jsonl` as one line each. A message asking the owner to act is `warn`
  with the `suruh-hantar` owner flag (R15) and starts with the alarm-clock sign; summaries are `info`. The host wrapper sends them.
- Owner notes `selaras <site> notis <text>` become proposals that still pass through the approval page.
- The ledger keeps post id, URL and time only; captions stay in memory for the run (K34).

## Rollback

Each piece is a separate module; removing `src/ejen/` leaves the driver, payments and chain code unchanged.
