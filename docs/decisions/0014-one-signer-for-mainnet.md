# 0014: One signer for mainnet

Date: 2026-12-04 · Status: accepted

## Context

The agent wallet (`dompet_ejen` in `config/rantaian.json`) is a Celo mainnet wallet holding real funds. Its key lives
on the host at `laluan_kunci` (default `~/.config/selaras/ejen.key`), never in the repo. Decision 0005 made
`bukaDompet` the only client that can send, and refused any transaction without the attribution tag. That is one
guard, and it does not care where the account came from: a key read from an environment variable (`akaunDariEnv`) or
a test that pointed at the real file could still sign on mainnet. Registration (ERC-8004), work receipts and the
wallet B import are about to be wired to this key, so the door has to be fixed first.

## Decision

- **Every mainnet signature goes through `src/rantaian/tandatangan.ts`.** It is the only file in `src/` that reads
  the agent key or builds an account from it (`muatAkaunEjen`, `bukaPenandatangan`, and `kunciEjenUntukImportBuy` for
  the single buy import caller). `akaunDariEnv` and the `SELARAS_EJEN_KEY` source are removed: a key in the
  environment leaks to child processes. The name stays in the CLI's secret filter as a leak detector only.
- **Two switches, house style.** `SELARAS_KERING` (any non-empty value) refuses before the key file is opened; it is
  read from the passed env and from `process.env`, so an injected `{}` cannot get past it. On mainnet
  (`rantai_id` = Celo's 42220) the caller must pass `SELARAS_HIDUP=1`; anything else is refused. Both are
  independent of the attribution tag check, and all three must pass.
- **Second layer in the client.** `bukaDompet(r, account, transport, env)` runs the same two switches before the tag
  check and before any client is built, so an account from any source cannot send on mainnet without
  `SELARAS_HIDUP=1` or during a dry run.
- **Test layer.** `vitest.config.ts` sets `SELARAS_KERING=1` for every test. Under Vitest, a key path outside the
  system temp folder is refused before reading, so even with both switches removed a test cannot reach the real
  key. Tests that need the live path clear the dry-run flag with `vi.stubEnv` (only `test/tandatangan.test.ts`,
  `test/rantaian-klien.test.ts`, `test/buy-hos.test.ts`) and pass `SELARAS_HIDUP: '1'` in an injected env object,
  never in `process.env`. Keys in tests are generated per run and written to a fresh temp folder.
- **Each guard is one marked line** (`// PAGAR:kering`, `hidup`, `ujian`, `hidup-klien`). The project gate deletes
  each marked line in a copy and requires the targeted tests to fail.
- After the guards, the file must hold a `0x` private key whose address equals `dompet_ejen`; error messages name the
  path or the derived address, never the file contents.
- `laluan_kunci` is checked at load: it starts with `~/` or `/` and resolves outside the repository.

The PRD is frozen (its hash is checked by the project gate), so this rule is recorded here rather than as a new PRD
line.

## Hand-over

- Registration: `daftar(bukaPenandatangan(r, { env: process.env }), klienBaca(r), r, kad.uri_kad)`, run on the host
  with `SELARAS_HIDUP=1` set for that one command.
- Wallet B import and payments: covered by the buy part of this decision, added with the guarded `buy-import` command.
  A scheduled run that pays with wallet B needs `SELARAS_HIDUP=1` passed to that container on purpose.
- Nothing in the repo (scripts, config, Dockerfile, `vitest.config.ts`) sets `SELARAS_HIDUP=1`.

## Consequences

Dry runs, the sandbox path and `/cuba` are unchanged: they never open the agent key. Turning on mainnet signing is an
explicit act by whoever runs the command. Roll back with `git revert` of the commits that added this module; there
is no data or deployment to undo.
