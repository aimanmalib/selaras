# 0005 One tagged chain client, and a verify script that tries several nodes

Date: 3 December 2026. Status: accepted.

## Context

Every transaction the agent sends on Celo must carry the attribution tag the event issues at enrolment, and none may leave
before that tag is in `config/rantaian.json`. The agent registers its ERC-8004 identity from its own wallet, serves a
registration file, and later sends a receipt for each verified change on a real shop site. A judge must be able to check
all of this without keys. The plan fixes these rules. It leaves open where the key comes from, the shape of the proof file,
and how verify reports things that have not happened yet.

## Decision

- `src/rantaian/klien.ts` is the only file that builds a signing client. It refuses, before any network call, when the tag
  is missing, and otherwise extends the viem wallet client with `withAttribution(code)` from `@celo/attribution-tags`.
  A test fails if any other source file builds a signing client or adds a tag.
- The agent key is read from the `SELARAS_EJEN_KEY` environment variable at run time. It is never a file in the repo.
- The registry interface was read from Celo mainnet on 3 December 2026: `register(string)` (selector `0xf2c298be`) and
  `Registered(uint256 indexed agentId, string agentURI, address indexed owner)`. The id is taken only from a `Registered`
  event emitted by the configured registry for the agent wallet.
- `/agent.json` follows the ERC-8004 registration file (`registration-v1`). Its text and links live in `config/ejen.json`.
  `registrations` stays empty until the id exists.
- A work receipt is a value-0 transaction from the agent wallet to itself. Its data is keccak256 of the work record as
  canonical JSON (keys sorted at every depth), followed by the tag. Receipts are refused for the sample site and for work
  that was not verified from outside. The dashboard labels them "Agent's own receipt, not outside usage".
- `npm run verify` reads `docs/proof/rantaian.json` (`{"transaksi": [{"hash", "jenis", "dompet", "jumlah"}]}`) and asks each
  configured node in turn, moving on when a node errors or returns an empty receipt. Wallet B is the agent wallet, used
  through the buy CLI. A check that cannot be made yet (no id, no recorded transaction) prints `PENDING` and does not fail.
  Any `FAIL` line gives exit code 1.
- The token's decimals are a config value (`usdt_perpuluhan`), so a payment amount is compared exactly.

## Consequences

- Nothing in this change sends a transaction. Registration, the transfer to wallet A and the first receipt wait for the tag.
- x402 payments are sent by the facilitator, so they carry no tag of ours. Verify checks them as token transfers instead.
- If the registry changes its interface, the event read fails loudly rather than guessing an id.
