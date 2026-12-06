# 0030: A demo watch presses "Try it" every two hours during judging

Date: 6 December 2026

## Context

Judges press the `/cuba` button on the live site. The existing check (`/healthz` every 5 minutes) only proves the server
answers; it would not notice a run that fails at the vault step, falls back to the fake driver, hangs, or spends money.

## Decision

`src/cuba/pengawal.ts` starts one run with `POST /cuba`, polls `/cuba/kerja/<id>` the way the page does, and counts `bayar`
rows in `/lejar.json` before and after. A problem is: driver other than `pemandu_dijangka`, a failed step, no end within
`had_saat`, or a payment (pay step `ok` or a new `bayar` row). Values live in `config/pengawal.json`. At most one owner
warning per UTC day (dated marker file, same as the `/healthz` check). A payment also writes `pengawal-cuba.henti`, and
later runs do nothing until someone removes it, because the `/cuba` budget is zero.

The file imports only `node:` modules so cron runs it with `node --experimental-strip-types` (node 22 from `~/.nvm`; cron's
own `node` is 18) without a build. Cron: every 2 hours at :37, until 12 December, one run per tick, well under the
`/cuba` rate limit (6 per 10 minutes per IP). Tests: `test/pengawal.test.ts`.

## Undo

Remove the cron line tagged `selaras pengawal cuba JC6`. The module is not imported by the server.
