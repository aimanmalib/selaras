# 0011: The scheduled run is a one-shot container; it waits without writing while setup is missing

Date: 2026-12-04. Status: accepted.

## Context
PRD K23 asks for a host cron that calls a wrapper, which runs `node dist/cli.js larian --semua` inside the app and then
sends queued owner notices with the host's `notify.sh`. The web container mounts the ledger read-only (decision 0009),
so a run inside it could not write its ledger lines. The vault session (P5) and the mainnet payment path (P3b, P4b) do
not exist yet, so for now no site can actually be run.

## Decision
- The wrapper starts a one-shot container from the image the web container runs (`docker run --rm`, same labels,
  `--read-only`, `--cpus=1.0`), with the state folder mounted read-write and the owner's stop-marker folder mounted
  read-only (`PERANAN_HENTI`). The web container keeps its read-only ledger.
- `larian --semua` (`src/ejen/jalan.ts`) walks `config/laman/*.json` in name order. Order of checks per site: the
  owner's stop switch (exit 5, nothing else happens), then what is missing: `peti` (no vault backend on this host) and
  `bayar` (no wallet A credentials, and no buy CLI with the attribution tag set). A site with anything missing prints
  one JSON line saying what it waits for and writes nothing: the ledger records what the agent did, and the public
  ledger keeps showing its labelled sample until the first real action.
- A ready site goes to the existing run (`larian`, decision 0007). P5 supplies the function that builds its
  dependencies around a real vault session.
- The wrapper also reads new lines of `state/notis-keluar.jsonl` (from a saved byte offset) and sends each through
  `notify.sh`: `warn` with `NOTIFY_PEMILIK=suruh-hantar` for lines asking the owner to act (R15), `info` otherwise.
- A five-minute health probe of the public `/healthz` sends at most one `warn` a day when it fails (M2).
- Cron lines carry `# ENTRI:2026-agents-open-for-business TAMAT:2026-12-12`; times come from `config/jadual.json`.

## Undo
Remove the cron lines marked with the entry tag. Nothing else depends on the schedule.
