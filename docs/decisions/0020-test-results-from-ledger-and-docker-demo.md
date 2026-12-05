# 0020 Test results come from the ledger, and the Docker demo reuses the deploy image

Date: 5 December 2026. Status: accepted.

## Context

The final README quotes test figures and the saving the agent brings (red-team note R10, PRD H9). Public numbers may only
come from the ledger or `docs/TEST-RESULTS.md`, and no minute count may be estimated by hand. Judges also need one command
that runs the whole app on their own machine with Docker and no keys (PRD M3).

## Decision

- `node dist/cli.js test-results [--vitest <report.json>] [--out docs/TEST-RESULTS.md]` writes the file. Figures:
  1. minutes from an Instagram post to the verified website change, joined `pos` → `cadangan.sumber` → `sah.kerja`;
  2. manual steps per change, counted from the `pandu` block of the site config (sign in, tab, one field per language,
     save, public check), so the number changes when the adapter does;
  3. days the website missed an announced change, summed from figure 1 and rounded up per job. There is no "before"
     figure because there is no ledger from before the agent.
  Demo-shop rows (`config/laman` `jenis: contoh`) and sandbox rows never count. Without real-site rows the file says
  "Not yet measured". Unit test counts come from a Vitest JSON report when one is passed.
- `demo/run.sh` builds `deploy/Dockerfile` (the same image the live demo runs), starts it read-only with a tmpfs state
  folder and `SELARAS_CUBA_PEMANDU=palsu`, and removes the container on exit or failure. `SELARAS_DEMO_IMAGE` skips the
  build; `SELARAS_DEMO_CHECK=1` opens the main pages once and exits with their status.

## Consequences

- Run `test-results` again after each live run that adds ledger rows (P13, P14) and commit the file; the README test
  sentence is updated from it.
- Rolling back = delete `src/lejar/keputusan*.ts` and the `test-results` line in `src/cli.ts`; nothing else reads them.
