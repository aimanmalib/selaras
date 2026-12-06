<p align="center"><img src="brand/logo.svg" alt="Selaras logo" width="88"></p>

<h1 align="center">Selaras</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Celo-mainnet%2042220-2f9e44" alt="Celo mainnet 42220">
  <img src="https://img.shields.io/badge/track-Agent%20Vault-181818" alt="Agent Vault track">
  <img src="https://img.shields.io/badge/licence-MIT-181818" alt="MIT licence">
</p>

<p align="center"><a href="https://selaras.sasateguh.com/cuba">Live demo: try one run</a> · <a href="https://cdn.jsdelivr.net/gh/aimanmalib/selaras@9f5ec1d101cee2a6c281160a49e92e65f809ed6d/video/demo.mp4">▶ Video (82 s)</a> · By Aiman Malib · <a href="README.ms.md">Bahasa Melayu</a></p>

Selaras is an agent that keeps a small shop's website in step with what the shop announces on Instagram. It buys one read of the
shop's Instagram profile over x402 on Celo, suggests a website notice, and after the owner approves it, signs in to the website's
admin through Agent Vault to save the change. The agent never sees the password, and its spending stays inside the rule set in
Agent Vault.

This is an entry for **Agents Open for Business** (Loops House × Celo), in the **Agent Vault track**.

<p align="center"><img src="docs/screens/cuba-desktop.png" alt="The try-it page: one run on the demo shop, step by step" width="900"></p>

## Evidence at a glance

As of 6 December 2026. A row says "Not yet recorded" until its proof exists; nothing here is a forecast.

| Track requirement | Proof |
|---|---|
| T1: signs in to a regular website through Agent Vault | Recorded 6 Dec 2026 on the sample shop: signed in with vault tokens and saved the notice ([session record](docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json)) |
| T2: x402 payment through Celo's facilitator, on mainnet | Recorded 6 Dec 2026: USD 0.005 USDT from the Agent Vault agent wallet for one Instagram read, settled by Celo's x402 facilitator ([0xe90ce5c7…](https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82)); `npm run verify` PASS |
| T3: an Agent Vault spending limit, and what happens when it is hit | Recorded 6 Dec 2026, 19:05 UTC. Agent Vault refused a USD 0.019 payment with `limit_reached` (per-payment cap, [its answer](docs/proof/had/2026-12-06T19-05-38-459Z.json)) and held a payment to a seller I had not approved (HTTP 202 pending, [its answer](docs/proof/had/2026-12-06T19-05-13-359Z.json)). Nothing was paid: the wallet held 0.488 USDT [before](docs/proof/had/2026-12-06T19-04-46Z-sebelum.json) and [after](docs/proof/had/2026-12-06T19-05-46Z-selepas.json). An earlier USD 0.007 read went through under the same cap ([0x4973727f…](https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec)); shown in the demo video from 0:48. |
| T4: the agent never sees the password or the card number | Contract test: [test/tiada-rahsia.test.ts](test/tiada-rahsia.test.ts); in the live session the screen went black after the vault filled the sign-in ([record](docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json)); shown in the demo video from 0:31. |
| T5: ERC-8004 identity from the agent's wallet | Agent #10279, registered 6 Dec 2026 from the agent wallet with the attribution tag ([0x2dee572a…](https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78)); `npm run verify` PASS |
| T6: public X post by a team member | Recorded 6 Dec 2026: [post on X](https://x.com/aimanmalib_/status/2129553945974673600) with a clip and the repo link |

`npm run verify` checks these rows against Celo mainnet itself: it prints `PASS`, `FAIL` or `PENDING` for the identity and for every
transaction listed in `docs/proof/rantaian.json`.

## Named user, the job, and what it saves

The first user is me, Aiman Malib. I run Sasa Teguh, a small web studio in Malaysia, and I look after websites for small shops.

The job: when a shop says something on Instagram, like "closed on Friday" or "Raya hours", the same notice goes on its website.

What it saves: by hand, one change is six steps. Sign in to the admin, open the tab, type the notice in Malay, type it in English, save, check the public page. On 6 December 2026, five runs in a row did those six steps through Agent Vault in 12 to 15 seconds each ([record](docs/proof/cuba/berturut.json)).

What is not done yet: every run so far is on the demo shop I built for this entry. No client shop uses Selaras, and nobody pays for it.

## The problem

A restaurant posts "closed on Monday for a family event" on Instagram. Customers who search the web land on the restaurant's own
website, which still shows normal hours, and they arrive at a locked door. The owner already said it once, on the channel they use
every day; updating the website is a second chore that is easy to forget. We quote no figure for how often this happens until the
ledger has measured it ([docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)).

## Who it is for

Small shops whose website is looked after by a web studio, like the builder's studio in Malaysia. There is no outside user yet:
the builder is the only user. The public demo uses **Warung Contoh**, a demo shop served by the same app, so anyone can watch the
whole flow without touching a real business.

## What the agent does

<p align="center"><img src="docs/flow.svg" alt="Shop posts, paid read over x402, candidate notice, owner approves, Agent Vault sign-in, website updated and checked" width="900"></p>

1. **Read.** The agent pays a buy service once (about USD 0.005) over x402 on Celo to read the shop's latest Instagram posts.
2. **Extract.** A small model pulls out a candidate notice: kind, date, short reason, and the exact words it relied on.
3. **Check.** Code rejects the candidate unless the quoted words appear in the caption and the date is real and within 60 days.
4. **Ask.** The owner gets one message with the proposed notice in English and Malay, and approves or edits it.
5. **Sign in.** The agent opens the website admin through Agent Vault. Agent Vault fills the login with its own tokens; the agent
   never reads the password, never runs scripts on the page and never takes a screenshot to decide what to do.
6. **Save and verify.** The agent writes only the field named in the site's config, saves, and checks the public page from outside.

## How this meets the brief

| Requirement (organiser's words) | Where it is met |
|---|---|
| Celo mainnet only | `config/rantaian.json` (chain 42220); the ledger opens on mainnet rows |
| Register the agent on ERC-8004 from the agent's wallet | `node dist/cli.js daftar` in `src/rantaian/daftar-arahan.ts`; registry address in `config/rantaian.json` |
| Public GitHub repo at registration | This repository |
| An attribution tag in every transaction | `mayTransact()` in `src/config.ts` refuses to send while `kod_atribusi` is empty |
| Code is written during the hackathon | [Commit history](https://github.com/aimanmalib/selaras/commits/main), from 2 December 2026 |
| T1: sign in to a regular website through Agent Vault | `src/peti/agentvault.ts` (the Agent Vault adapter) and `src/laman/pandu.ts` (the site adapter) |
| T2: at least one x402 payment through Celo's facilitator | `src/bayar/`; `npm run verify` fails a payment not sent by the facilitator |
| T3: a spending limit in Agent Vault, and what happens when it is hit | `config/bajet.json`; `node dist/cli.js ukur-had` keeps Agent Vault's answer in `docs/proof/had/` (one refusal, one hold, one payment so far) |
| T4: the agent never sees the card number or password | `test/tiada-rahsia.test.ts`, `test/peti-kontrak.test.ts` |
| T5: ERC-8004 identity | `id_ejen` in `config/rantaian.json`, served at [/agent.json](https://selaras.sasateguh.com/agent.json) |
| T6: public X post by a team member | [Post on X](https://x.com/aimanmalib_/status/2129553945974673600) |

## What Agent Vault does here

Agent Vault holds the only way into the website admin. The owner types the admin password once into Agent Vault; the agent asks
the vault to fill the sign-in form with tokens and never receives the values. After that fill, the driver refuses page scripts,
field reads, the clipboard and screenshots used for decisions. Agent Vault also holds the agent's card, and its limits (not our
code) decide whether a payment goes through.

### Why not an API key?

This pattern is for admin pages whose owner does not control the code: hosted site builders and plans that give no narrow API key.
It needs no change to the client's site, and the agent gets its own named admin user, so the site's admin log shows which
changes it made. I build my clients'
sites, so I could have added an API key. I did not, because the point is a pattern that works on admin pages I do not control.

### Why buy, not Instagram's API?

Instagram's official API needs a Facebook app and an app review for every shop. A buy read is one x402 payment, with no account on
the shop's side.

## What ran on Celo mainnet

Four transactions, all listed in `docs/proof/rantaian.json` and checked by `npm run verify`:

| What | From | Transaction |
|---|---|---|
| ERC-8004 registration, agent #10279, with the attribution tag | agent wallet | [0x2dee572a…](https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78) |
| CELO → USDT swap, with the attribution tag | agent wallet | [0x27dc70b8…](https://celoscan.io/tx/0x27dc70b87ebf8b79799e63ccb6fd43826b196d5484ab26f883f013dcf557dd5b) |
| x402 read, USD 0.005 | Agent Vault wallet | [0xe90ce5c7…](https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82) |
| x402 read, USD 0.007 (the spending-rule test) | Agent Vault wallet | [0x4973727f…](https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec) |

The agent wallet is
[0x78d8Eca58b17E25dE49a91595eDceb7edC026696](https://celoscan.io/address/0x78d8Eca58b17E25dE49a91595eDceb7edC026696). The
[ledger](https://selaras.sasateguh.com/lejar) shows the two payments with their hashes.

## Try it

The steps are also in [docs/judge-path.md](docs/judge-path.md).

1. **In the browser, no wallet.** Open <https://selaras.sasateguh.com/cuba> and press **Run it on the demo shop**. You should see
   six steps fill in: price check, payment on Celo, proposal, sign-in through the vault, check of the public site, and the
   spending rule test, and the notice the run wrote in Malay and English. The page says which vault driver ran. With the fake
   driver the run writes to a copy of the demo shop admin; with the real Agent Vault driver it writes to the demo shop itself,
   and the notice shows on <https://selaras.sasateguh.com/contoh>.
2. **The ledger.** Open <https://selaras.sasateguh.com/lejar>. You should see mainnet rows only, each payment with a Celoscan link,
   or "No mainnet activity yet" while there are none. `?rangkaian=testnet` shows the sandbox rows.
3. **The proof page.** Open <https://selaras.sasateguh.com/bukti>. You should see T1 to T6, each marked "Recorded" with a link, or
   "Not yet recorded".
4. **The checks, with Node 22:**

   ```sh
   git clone https://github.com/aimanmalib/selaras.git
   cd selaras
   npm ci
   npm test               # unit tests
   npm run verify         # identity and recorded transactions, checked on Celo mainnet
   ```

5. **The whole app on your machine, with Docker only:** `demo/run.sh`, then open <http://localhost:8080/cuba>. This is a
   simulation with no keys: the fake vault driver, no payment and no real website.

## Spending rule

The Agent Vault agent card has three limits, mirrored in `config/bajet.json`: USD 0.006 per payment, USD 0.25 a week and USD 1.00
over 30 days. A normal read costs about USD 0.005.

Spending limit, and what happened when the agent hit it: the agent card allows at most one cent per payment (I typed USD 0.006,
and the dashboard shows "Up to $0.01"). On 6 Dec 2026 (19:05 UTC) the agent asked Agent Vault to pay USD 0.019 for one read. Agent
Vault refused with limit_reached, nothing was paid, and the run stopped. Agent Vault's own answer:
[docs/proof/had/2026-12-06T19-05-38-459Z.json](docs/proof/had/2026-12-06T19-05-38-459Z.json). An earlier USD 0.007 read went through under the same cap: https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec

Seller rule, and what happened when the agent hit it: Agent Vault asks me before the first payment to a seller I have not
approved. On 6 Dec 2026 (19:05 UTC) the agent tried to pay a seller that was not approved. Agent Vault held the payment (HTTP 202,
pending) and asked me. I did not approve it and nothing was paid. The wallet still held 0.488 USDT afterwards. Agent Vault's own
answer: [docs/proof/had/2026-12-06T19-05-13-359Z.json](docs/proof/had/2026-12-06T19-05-13-359Z.json)

## What already exists, and the difference

People pay an assistant to copy announcements across, or embed an Instagram feed widget that shows the post but never changes the
opening hours. Zapier or Make can move text between apps, but only with an API key or a stored password for the website. CMS
plugins work inside one platform. Selaras keeps the website password out of the agent entirely: the owner types it once into Agent
Vault, and the agent works with tokens.

## Judging criteria, and where to look

- **Quality of the integration.** Agent Vault holds the only way into the website admin, and it holds the agent's wallet. To reproduce the core flow, press the button on https://selaras.sasateguh.com/cuba (a real Agent Vault session, about 15 seconds), then run `npm ci && npm test && npm run verify`. Code: `src/peti/agentvault.ts` and `src/bayar/`. When the agent asked to pay USD 0.019, above the card's cap, Agent Vault refused with `limit_reached` ([its answer](docs/proof/had/2026-12-06T19-05-38-459Z.json)).
- **Innovation and value proposition.** A shop updates its website by doing what it already does, posting on Instagram. Before Agent Vault, an agent could do this job only if someone gave it the admin password.
- **A named user and a real job done.** See "Named user, the job, and what it saves" above: my own studio, six manual steps done in 12 to 15 seconds, on the demo shop only so far.
- **Real use.** 2 paid reads on Celo mainnet from the Agent Vault wallet, each with its hash on the [ledger](https://selaras.sasateguh.com/lejar). All of them are mine.

## Honest notes

- Mainnet so far: one ERC-8004 registration, one CELO→USDT swap, and two x402 reads paid from the Agent Vault wallet (see Evidence). The only website change so far is on the sample shop. Each row of "Evidence at a glance" stays "Not yet
  recorded" until its proof exists.
- x402 payments are sent by the facilitator, so they do not carry our attribution tag; the transactions the agent sends itself do.
- Selaras changes one field, the shop notice. A dated closure row on the website was planned but not built before code freeze,
  so this entry makes no claim about booking forms or search listings.
- There is no outside user yet; the builder is the only user. Nobody pays for Selaras.
- The try-it page runs through the real Agent Vault on the demo shop ([five runs in a row](docs/proof/cuba/berturut.json)).
  The try-it page does not buy a new read (its daily read budget is zero): a run uses the newest mainnet paid read in the
  ledger and links it on Celoscan, and the spending rule step shows Agent Vault's last recorded answer to a rule test.

## Tests

From [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md), generated from the ledger by `node dist/cli.js test-results`: 334 unit tests
pass in 34 files. They cover the English and Malay text files, every config file, the attribution-tag guard, the blind vault
driver, payments and their fallbacks, the ledger, and the try-it run. The same file holds the three figures for the saving (time
from post to website, steps a person no longer does, days the website missed a change); figures without ledger data say "Not yet
measured". Browser tests (Playwright) run in GitHub Actions on every push.

## How AI was used

The code and documents are written with Claude Code (Anthropic), an AI coding agent, under the owner's direction. Inside the
product, a model only extracts a candidate notice; code checks it and the owner approves it. Details are in
[AI_USAGE.md](AI_USAGE.md).

## Documentation

- Judge path: [docs/judge-path.md](docs/judge-path.md)
- Test results: [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)
- Decisions: [docs/decisions](docs/decisions/)
- Changes: [CHANGELOG.md](CHANGELOG.md)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · Security: [SECURITY.md](SECURITY.md)

## License

MIT, see [LICENSE](LICENSE).
