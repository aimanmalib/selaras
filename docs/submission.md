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

```text
Selaras keeps a small shop's website in step with what the shop says on Instagram.

I run a small web studio in Malaysia and look after websites for small shops. Their owners talk to customers on Instagram. The website is my job, and it falls behind. For this hackathon the agent runs on a demo shop I built for it. I am its only user so far.

What the agent does

1. It pays USD 0.005 to read the shop's latest Instagram posts. The payment goes over x402 on Celo to a service on buy.
2. It proposes a notice and shows the post it came from. Nothing is written until the owner approves or edits it on a phone.
3. It signs in to the site's admin through Agent Vault and saves the notice. The agent holds tokens only. Agent Vault types the real password inside its own browser. After that fill the agent's screenshots come back black, so it works blind and then checks the public page from outside.
4. It writes every payment and every change to a public ledger.

What Agent Vault makes possible

Before, handing this job to an agent meant handing it the admin password. Now the password stays in the vault and works on that one website only. The agent that edits the site has never seen it.

Track requirements

- Website signed in to through Agent Vault: the demo shop at https://selaras.sasateguh.com/contoh, on its own admin sign-in page. Session record: https://github.com/aimanmalib/selaras/blob/main/docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json
- x402 payment through Celo's facilitator from the Agent Vault agent wallet: https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82 (USD 0.005 USDT, one Instagram read; npm run verify PASS)
- Spending limit, and what happened when the agent hit it: the agent card allows at most one cent per payment (I typed USD 0.006, and the dashboard shows "Up to $0.01"). On 6 Dec 2026 (19:05 UTC) the agent asked Agent Vault to pay USD 0.019 for one read. Agent Vault refused with limit_reached, nothing was paid, and the run stopped. Agent Vault's own answer: https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-38-459Z.json. An earlier USD 0.007 read went through under the same cap: https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec
- Seller rule, and what happened when the agent hit it: Agent Vault asks me before the first payment to a seller I have not approved. On 6 Dec 2026 (19:05 UTC) the agent tried to pay a seller that was not approved. Agent Vault held the payment (HTTP 202, pending) and asked me. I did not approve it and nothing was paid. The wallet still held 0.488 USDT afterwards. Agent Vault's own answer: https://github.com/aimanmalib/selaras/blob/main/docs/proof/had/2026-12-06T19-05-13-359Z.json
- ERC-8004 identity: agent #10279, registered from the agent wallet with the attribution tag: https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78
- Public X post by a team member: https://x.com/aimanmalib_/status/2129553945974673600
- The agent never sees the password: the same session record shows the vault filled the sign-in and the agent's screen went black after it. Contract test: https://github.com/aimanmalib/selaras/blob/main/test/tiada-rahsia.test.ts

Wallets

The agent wallet is 0x78d8Eca58b17E25dE49a91595eDceb7edC026696. Every transaction it sends carries the attribution tag celo_05213b7acbd4. The Agent Vault agent wallet is 0x9cd260db76009c6e63b3f95fc66919ed460ee1c2, and Agent Vault holds its key. x402 settlements are sent by Celo's facilitator and carry no tag.

Honest notes

There is no outside user yet. I am the only user. Mainnet activity is small and all of it is mine: one identity registration, one swap to fund the wallets, and two paid reads (one of them the limit test above). Every transaction is checked by npm run verify against Celo mainnet.

Try it

https://selaras.sasateguh.com/cuba runs the flow on the demo shop: Agent Vault signs in and saves a notice, and the agent checks the public page. Paid reads are switched off on that page for now. Five runs in a row on 6 December all finished, each in 12 to 15 seconds (https://github.com/aimanmalib/selaras/blob/main/docs/proof/cuba/berturut.json).

Built by me with an AI coding agent (Claude Code). All code was written during the hackathon, from 2 December 2026. MIT licence.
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
| Walkthrough video URL | https://youtu.be/NalK422cZbg (unlisted, 80 seconds, narration is an AI clone of the owner's voice) |
| Public X post | https://x.com/aimanmalib_/status/2129553945974673600 |
| Founder handle on X | @aimanmalib_ |
| Website for the Agent Vault sign-in | https://selaras.sasateguh.com/contoh |
| Agent wallet | 0x78d8Eca58b17E25dE49a91595eDceb7edC026696 |
| Prize wallet (CELO) | 0x0972De2881129a1e4CC1DeF952ce7c5Fda4ED4B7 (owner's choice, 6 Dec) |
