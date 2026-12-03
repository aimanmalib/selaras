# 0004 A blind vault driver, with the blocks enforced on our side too

Date: 3 December 2026. Status: accepted.

## Context

Selaras signs in to a website through Agent Vault. After a token fill, Agent Vault blocks the agent from reading the page:
captures come back black, and value reads and page scripts are refused. We want the same promise to hold in our own code,
so that a bug or a later change cannot quietly start reading a field, and we want to test the site adapters without keys.
The plan fixes the interface and the named error codes. It leaves the shape of the code and the test double open.

## Decision

- `src/peti/sesi.ts` wraps any backend browser in a session with exactly ten methods (`pergi`, `klik`, `tekan`, `isi`,
  `isiToken`, `kira`, `tunggu`, `perhati`, `tangkap`, `tutup`). There is no script runner, field read or clipboard
  method, and the session object is frozen. A contract test fails if any other method appears.
- After the first `isiToken` the session is blind. Selectors that test a field value, or match text with digits, are
  refused with `sensitive_data_blocked` before the call reaches the backend.
- `isiToken` accepts only a token the vault catalogue gave out for the current host. A password field never takes plain
  text, and a token can never be typed as plain text.
- Each session keeps a record with counts and flags only: hosts, how many token and plain fills, the first error code,
  and the SHA-256 and black/not-black result of the captures before and after the fill. Values are never recorded.
- The 19 error codes (PRD 5.3 plus red-team note R18) map to one of three actions: try later, stop, or stop and report.
  A bot check is "stop and report", with no bypass. Unknown codes are re-thrown, not guessed. The wait before a retry
  is in `config/peti.json`, and the text shown to people is in `locales/*.json`.
- `src/peti/palsu.ts` is a fake vault and sample site that copies Agent Vault's blocks (blind after a fill, black
  captures, HTTPS only, two sessions at a time). It logs each call before its own blocks, so tests can tell whether
  our driver stopped a call or let it through.
- The site adapter (`src/laman/pandu.ts`) reads every selector from the `pandu` block in `config/laman/<id>.json`. It
  tries to sign in once per run, and the dry run counts selectors without filling or saving anything.
- In config, the password field selector key is named `kunci`, not `kata_laluan`. The "no secrets" scan looks for
  password-named keys with values, and a selector under that name would be a false alarm.

## Measured

Two sabotage runs on 3 December 2026: adding a field-read method to the session, and removing the blind selector
check. Each turned a contract test red. Both were reverted.

## How to undo

The driver is self-contained in `src/peti/` and `src/laman/`. The real Agent Vault adapter (a later step) implements
the `Pelayar` interface in `src/peti/jenis.ts`. Dropping our own blocks would only mean deleting checks in `sesi.ts`,
and the contract tests would say so.
