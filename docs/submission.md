# Submission text

The text the owner pastes into the Loops House form for **Agents Open for Business** (Agent Vault track). It is a draft: the owner
reads it and decides what is submitted. Every figure comes from the public ledger, the recorded proof files or the config. A
sentence whose figure is not recorded yet is left out, not softened. Every owner slot is now filled.

Status on 6 December 2026: no outside user. On Celo mainnet: ERC-8004 agent #10279, one CELO→USDT swap and two x402 reads paid from the Agent Vault wallet. The text says exactly that.

## Tagline

```text
An agent that keeps a small shop's website in step with its Instagram. It pays per read over x402 on Celo and signs in to the site's admin through Agent Vault, without ever seeing the password.
```

## Overview

The short form (Version E) is the one to paste into the Overview field.

```text
Selaras keeps a small shop's website in step with what the shop says on Instagram.

I run Sasa Teguh, a small web studio in Malaysia. My clients are small shops. They tell their customers everything on Instagram, and the website falls behind, because someone has to sign in to the admin and type it again.

The agent pays USD 0.005 over x402 on Celo for one read of the shop's Instagram and drafts a notice in Malay and English. Nothing is saved until the owner approves the exact text. Then the agent signs in to the site's admin through Agent Vault and saves it. It holds two tokens and never sees the password. Before Agent Vault, I would have had to give it the admin password.

Who uses it, and what it saves

Today the only user is me, on a demo shop I built for this hackathon. By hand, one change is six steps. On 6 December, five runs in a row did them in 12 to 15 seconds each. Mainnet activity is small and all of it is mine.

Track requirements

- Website signed in to through Agent Vault: https://selaras.sasateguh.com/contoh (the demo shop's admin). Record: https://github.com/aimanmalib/selaras/blob/main/docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json
- x402 payment from the Agent Vault agent wallet: https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82 (USD 0.005)
- Spending limit, and what happened when the agent hit it: the agent card allows at most one cent per payment. On 6 Dec 2026 (19:05 UTC) the agent asked Agent Vault to pay USD 0.019 for one read. Agent Vault refused with limit_reached, nothing was paid, and the run stopped. https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-38-459Z.json
- Seller rule, and what happened when the agent hit it: Agent Vault asks me before the first payment to a seller I have not approved. On 6 Dec 2026 (19:05 UTC) the agent tried to pay a seller that was not approved. Agent Vault held the payment (HTTP 202, pending) and asked me. I did not approve it and nothing was paid. https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-13-359Z.json
- ERC-8004 identity: agent #10279. https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78
- The agent never sees the password: two token fills, then a black screenshot. Test: https://github.com/aimanmalib/selaras/blob/main/test/tiada-rahsia.test.ts
- Public X post: https://x.com/aimanmalib_/status/2129553945974673600

Try it: https://selaras.sasateguh.com/cuba runs the flow through the real Agent Vault in about 15 seconds.

Built by me with an AI coding agent (Claude Code). The video narration is an AI clone of my own voice. All code was written during the hackathon, from 2 December 2026. MIT licence.
```

## Long form

The same facts at full length, kept for reference. It is not the Overview.

```text
Selaras keeps a small shop's website in step with what the shop says on Instagram.

I run Sasa Teguh, a small web studio in Malaysia. My clients are small shops. They tell their customers everything on Instagram: closed on Friday, a new branch, Raya hours. The website is my job, and it falls behind, because someone has to sign in to the admin and type it again.

What the agent does

1. It pays USD 0.005 over x402 on Celo for one read of the shop's Instagram. The payment leaves the Agent Vault agent wallet and goes to a service on buy.
2. It drafts a notice in Malay and English. Nothing is saved until the owner approves the exact text from a one-time link.
3. It signs in to the site's admin through Agent Vault and saves the notice. The agent holds two tokens. Agent Vault types the real email and password inside its own browser. After that fill the agent's own screenshot comes back black, so it saves blind and then reads the public page from outside to check.
4. It writes every payment and every change to a public ledger.

What Agent Vault makes possible

Small shop sites run on hosted builders that give no narrow API key, only an admin sign-in. Before, an agent could do this job only if I gave it the admin password. Now the password stays in the vault, and the agent that edits the site has never seen it.

Who uses it, and what it saves

Today the only user is me, on a demo shop I built for this hackathon. No outside shop uses it yet. By hand, one change is six steps: sign in, open the tab, type the notice in Malay, type it in English, save, check the public page. On 6 December, five runs in a row did the same six steps in 12 to 15 seconds each (https://github.com/aimanmalib/selaras/blob/main/docs/proof/cuba/berturut.json).

Track requirements

- Website signed in to through Agent Vault: https://selaras.sasateguh.com/contoh, on the demo shop's own admin sign-in page. Session record: https://github.com/aimanmalib/selaras/blob/main/docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json
- x402 payment through Celo's facilitator, from the Agent Vault agent wallet: https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82 (USD 0.005 in USDT, one Instagram read)
- Spending limit, and what happened when the agent hit it: the agent card allows at most one cent per payment (I typed USD 0.006, and the dashboard shows "Up to $0.01"). On 6 Dec 2026 (19:05 UTC) the agent asked Agent Vault to pay USD 0.019 for one read. Agent Vault refused with limit_reached, nothing was paid, and the run stopped. Agent Vault's own answer: https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-38-459Z.json. An earlier USD 0.007 read went through under the same cap: https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec
- Seller rule, and what happened when the agent hit it: Agent Vault asks me before the first payment to a seller I have not approved. On 6 Dec 2026 (19:05 UTC) the agent tried to pay a seller that was not approved. Agent Vault held the payment (HTTP 202, pending) and asked me. I did not approve it and nothing was paid. The wallet still held 0.488 USDT afterwards. Agent Vault's own answer: https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-13-359Z.json
- ERC-8004 identity: agent #10279, registered from the agent wallet with the attribution tag: https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78
- The agent never sees the password: the session record shows two token fills and a black screenshot after them. Contract test: https://github.com/aimanmalib/selaras/blob/main/test/tiada-rahsia.test.ts
- Public X post: https://x.com/aimanmalib_/status/2129553945974673600

Check it yourself

https://selaras.sasateguh.com/cuba runs the flow on the demo shop through the real Agent Vault and takes about 15 seconds. Paid reads are switched off on that page, so it reuses the last paid read. From the repo: npm ci, npm test, npm run verify (every check against Celo mainnet prints PASS).

Wallets

The agent wallet is 0x78d8Eca58b17E25dE49a91595eDceb7edC026696. Every transaction it sends carries the attribution tag celo_05213b7acbd4. The Agent Vault agent wallet is 0x9cd260db76009c6e63b3f95fc66919ed460ee1c2, and Agent Vault holds its key. x402 settlements are sent by Celo's facilitator and carry no tag.

Honest notes

Mainnet activity is small and all of it is mine: one identity registration, one swap to fund the wallets, and two paid reads, one of them the USD 0.007 read above. The demo shop is not a real business.

Built by me with an AI coding agent (Claude Code). The video narration is an AI clone of my own voice. All code was written during the hackathon, from 2 December 2026. MIT licence.
```

## X post

Posted from @aimanmalib_ on 6 December 2026 with the demo clip attached: https://x.com/aimanmalib_/status/2129553945974673600 X counts the link as 23 characters.

```text
Shop websites go stale while the shop posts on Instagram.

So I built Selaras: an agent that reads the shop's posts, priced per read over x402 on @Celo, and updates the site by signing in through @selfxyz Agent Vault. It never sees the password.

github.com/aimanmalib/selaras
```

## Other form fields

| Field | Value |
|---|---|
| Name | Selaras |
| Repository URL | https://github.com/aimanmalib/selaras |
| Demo URL | https://selaras.sasateguh.com |
| Walkthrough video URL | https://cdn.jsdelivr.net/gh/aimanmalib/selaras@9f5ec1d101cee2a6c281160a49e92e65f809ed6d/video/demo.mp4 (82 seconds; Agent Vault's refusal from 0:48, the blind sign-in record from 0:31; narration is an AI clone of the owner's voice) |
| Public X post | https://x.com/aimanmalib_/status/2129553945974673600 |
| Founder handle on X | @aimanmalib_ |
| Website for the Agent Vault sign-in | https://selaras.sasateguh.com/contoh |
| Agent wallet | 0x78d8Eca58b17E25dE49a91595eDceb7edC026696 |
| Prize wallet (CELO) | 0x0972De2881129a1e4CC1DeF952ce7c5Fda4ED4B7 (owner's choice, 6 Dec) |
