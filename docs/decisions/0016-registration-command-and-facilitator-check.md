# 0016: One registration command, and verify checks who sent each payment

Date: 2026-12-05. Status: accepted.

## Context
The ERC-8004 registration code existed (`daftar` in `src/rantaian/identiti.ts`) but no command ran it, and nothing
stopped a registration that would point the registry at a broken agent card. `npm run verify` checked owner, status,
tag and token transfer, but not that an x402 payment was settled by the facilitator, which is what makes it an x402
payment rather than any transfer to the seller.

## Decision
- `selaras daftar [--kering]` (`src/rantaian/daftar-arahan.ts`). Before the key is read it refuses with exit code 3
  when `kod_atribusi` is empty, the chain is not 42220, or the card image or card URI in `config/ejen.json` does not
  answer 200. An already registered agent exits 0 without a second registration.
- `--kering` estimates gas for the tagged `register(uri)` call from the wallet address alone and sends nothing.
- A live run goes through `bukaPenandatangan` (decision 0014), writes `id_ejen` to `config/rantaian.json` and appends the
  hash to `docs/proof/rantaian.json`, both by temp file and rename.
- `config/rantaian.json` gains `fasilitator_x402`, read from `GET https://api.x402.celo.org/supported` (`signers` for
  `eip155:42220`) on 5 Dec 2026. `verify` now FAILs a payment whose transaction was sent by any other address, and FAILs
  a registration whose Registered event does not carry the configured id for the agent wallet.
- `test/fixtures/rantaian/resit-lulus.json` holds synthetic receipts. The suite checks that they PASS and that four
  mutants (wrong owner, tag removed, wrong facilitator, wrong id) exit 1.

## Consequences
If the facilitator rotates its signer, verify FAILs real payments until the config is updated from `/supported`.
Undo: drop the facilitator line in `sahkan.ts` and the field in config.
