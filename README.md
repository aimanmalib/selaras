<p align="center"><img src="brand/logo.svg" alt="Selaras logo" width="88"></p>

<h1 align="center">Selaras</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Celo-mainnet%2042220-2f9e44" alt="Celo mainnet 42220">
  <img src="https://img.shields.io/badge/track-Agent%20Vault-181818" alt="Agent Vault track">
  <img src="https://img.shields.io/badge/licence-MIT-181818" alt="MIT licence">
</p>

<p align="center">By Aiman Malib · <a href="README.ms.md">Bahasa Melayu</a></p>

Selaras is an agent that keeps a small shop's website in step with what the shop announces on Instagram. It buys one read of the
shop's Instagram profile over x402 on Celo, suggests a website notice, and after the owner approves it, signs in to the website's
admin through Agent Vault to save the change. The agent never sees the password, and its spending stays inside the rule set in
Agent Vault.

This is an entry for **Agents Open for Business** (Loops House × Celo), in the **Agent Vault track**.

> **Status, 2 December 2026:** the project started today. This page describes what the agent does and how each track requirement
> will be met. Every line in "Evidence at a glance" stays empty until the proof exists; nothing here is claimed before it runs.

## Evidence at a glance

| What | Proof |
|---|---|
| First real website change (API value before and after, with hash) | Not yet recorded |
| x402 payments made by the agent on Celo mainnet | Not yet recorded |
| A payment refused by the Agent Vault spending limit | Not yet recorded |
| ERC-8004 agent identity (8004scan) | Not yet registered |

## The problem

A restaurant posts "closed on Monday for a family event" on Instagram. Customers who search the web land on the restaurant's own
website, which still shows normal hours, and they arrive at a locked door. The owner already said it once, on the channel they use
every day; updating the website is a second chore that is easy to forget. We will measure how often this happens for our user
(posts with closures, special hours or offers over the last 60 days, and how many reached the website) before we quote a number.

## Who it is for

The first user is a small restaurant in Malaysia whose website is run by the builder's studio. We name the restaurant here only
after it agrees. Until then, the public demo uses **Warung Contoh**, a demo shop served by the same app, so anyone can watch the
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
| Celo mainnet only | `config/rantaian.json` (chain 42220) |
| Register the agent on ERC-8004 from the agent's wallet | Identity registry address in `config/rantaian.json`; agent id recorded after registration |
| Public GitHub repo at registration | This repository |
| An attribution tag in every transaction | `mayTransact()` in `src/config.ts` refuses to send while the tag is empty |
| Code is written during the hackathon | Commit history, starting 2 December 2026 |
| T1: sign in to a regular website through Agent Vault | The demo shop first, then the restaurant's own admin once it agrees |
| T2: at least one x402 payment through Celo's facilitator | Ledger rows of kind `bayar`, each with a transaction hash |
| T3: a spending limit in Agent Vault, and what happens when it is hit | Limits in `config/bajet.json`; refused payments stored as `ditolak-had` |
| T4: the agent never sees the card number or password | Blind session driver with a contract test (planned for the driver slice) |
| T5: ERC-8004 identity | `id_ejen` in `config/rantaian.json` after registration |
| T6: public X post by a team member | Linked here after the owner posts it |

## Judging criteria, and where to look

- **Quality of the integration:** Agent Vault holds the only key to the website. Without it the agent cannot do its job.
- **Innovation and value:** a shop updates its website by doing what it already does, posting on Instagram.
- **Named user and a real job:** the restaurant above, once it agrees; the job is keeping closures and special hours correct.
- **Real use:** each run pays for its read on Celo; the ledger lists every payment with its hash.

## What already exists, and the difference

People pay an assistant to copy announcements across, or embed an Instagram feed widget that shows the post but never changes the
opening hours. Zapier or Make can move text between apps, but only with an API key or a stored password for the website. CMS
plugins work inside one platform. Selaras keeps the website password out of the agent entirely: the owner types it once into Agent
Vault, and the agent works with tokens.

## Try it

The project needs Node 22. The commands below install it and run the checks; the live run and the demo shop are added in the next
steps of the build.

```sh
git clone https://github.com/aimanmalib/selaras.git
cd selaras
npm ci
npm run check          # lint, type check and unit tests
npm run build && node dist/cli.js config
```

## Spending rule

The Agent Vault agent card has three limits, mirrored in `config/bajet.json`: USD 0.006 per payment, USD 0.25 a week and USD 1.00
over 30 days. A read costs about USD 0.005, so one normal read passes and a deeper read is refused by Agent Vault itself.

## Tests

`npm test` runs the unit tests with Vitest. Today they check that the English and Malay text files carry the same keys and
placeholders, that every config file has the right shape, that no transaction can be sent before the attribution tag is set, and
that the Agent Vault driver goes blind after the first token fill: it refuses page scripts, field reads, clipboard and selectors
that test for digits, and only a vault token can reach a credential field.

## Honest notes

- The project is at day one. No payment, identity or website change has happened yet, and this page claims none.
- x402 payments are sent by the facilitator, so they do not carry our attribution tag; the transactions the agent sends itself do.
- The first user is a client of the builder's studio, not an independent customer.

## How AI was used

The code and documents are written by an AI coding agent under the owner's direction. Inside the product, a model only extracts a
candidate notice; code checks it and the owner approves it. Details are in [AI_USAGE.md](AI_USAGE.md).

## Documentation

- Decisions: [docs/decisions](docs/decisions/)
- Changes: [CHANGELOG.md](CHANGELOG.md)

## License

MIT, see [LICENSE](LICENSE).
