# Submission text

The text the owner pastes into the Loops House form for **Agents Open for Business** (Agent Vault track). It is a draft: the owner
reads it and decides what is submitted. Every figure comes from the public ledger, the recorded proof files or the config. A
sentence whose figure is not recorded yet is left out, not softened. Slots marked `<<owner: …>>` are filled once the owner has
done that step.

Status on 6 December 2026: no outside user, and nothing has run on Celo mainnet yet. The text says so.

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
- The agent never sees the password: the same session record shows the vault filled the sign-in and the agent's screen went black after it. Contract test: https://github.com/aimanmalib/selaras/blob/main/test/tiada-rahsia.test.ts

Wallets

The agent wallet is 0x78d8Eca58b17E25dE49a91595eDceb7edC026696. Every transaction it sends carries the attribution tag celo_05213b7acbd4. The Agent Vault agent wallet is 0x9cd260db76009c6e63b3f95fc66919ed460ee1c2, and Agent Vault holds its key. x402 settlements are sent by Celo's facilitator and carry no tag.

Honest notes

There is no outside user yet. I am the only user. No payment has run on Celo mainnet yet, and the agent has no ERC-8004 identity yet: the agent wallet has sent no transaction, and the public ledger shows no mainnet row (https://selaras.sasateguh.com/lejar).

Try it

https://selaras.sasateguh.com/cuba runs the flow on the demo shop: Agent Vault signs in and saves a notice, and the agent checks the public page. Paid reads are switched off on that page for now. Five runs in a row on 6 December all finished, each in 12 to 15 seconds (https://github.com/aimanmalib/selaras/blob/main/docs/proof/cuba/berturut.json).

Built by me with an AI coding agent (Claude Code). All code was written during the hackathon, from 2 December 2026. MIT licence.
```

## X post

The owner posts this from their own account, with the demo clip attached. X counts the link as 23 characters.

```text
Shop websites fall behind what the shop posts on Instagram. I built Selaras: an agent that pays per read over x402 on @Celo and updates the site by signing in through @selfxyz Agent Vault. It never sees the password. Demo clip below. github.com/aimanmalib/selaras
```

## Other form fields

| Field | Value |
|---|---|
| Name | Selaras |
| Repository URL | https://github.com/aimanmalib/selaras |
| Demo URL | https://selaras.sasateguh.com |
| Walkthrough video URL | `<<owner: YouTube link>>` (file: `video/demo.mp4`, 80 seconds) |
| Public X post | `<<owner: link to the post>>` |
| Founder handle on X | @aimanmalib_ |
| Website for the Agent Vault sign-in | https://selaras.sasateguh.com/contoh |
| Agent wallet | 0x78d8Eca58b17E25dE49a91595eDceb7edC026696 |
| Prize wallet (CELO) | `<<owner: a wallet the owner holds the key to>>` |
