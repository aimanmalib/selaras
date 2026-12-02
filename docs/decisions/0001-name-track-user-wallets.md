# 0001: Name, track, user, two wallets, editable slots

- Status: accepted
- Date: 2026-12-02

## Context

The entry is for Agents Open for Business (Loops House × Celo). Each track has its own gate requirements, and a project that misses
one is not scored in that track. We have five days, one builder agent and one owner.

## Decision

- **Name:** Selaras (Malay for "in step"). The agent keeps a shop's website in step with what the shop announces on Instagram.
- **Track:** Agent Vault (Online & Onchain Checkout). Signing in to a regular website through Agent Vault meets the website
  requirement, so there is no card checkout.
- **User:** a small restaurant whose website is managed by the builder's studio. The restaurant is named in public only after it
  agrees. Until then the public demo uses a demo shop, "Warung Contoh", served by the same app.
- **Two wallets:** Wallet A is the Agent Vault agent wallet (its spending limits are the rule shown in the demo). Wallet B is the
  agent's own key, used through the `@celo/buy` CLI, so that public demo runs never use up Wallet A's plan quota. The choice is a
  config value (`dasar_dompet: av-dahulu`).
- **Slots:** the agent may change only the fields named in `config/laman/<site>.json` (`notice` first, `closures` later). Nothing
  else on a website is writable.
- **No transaction before the tag:** `mayTransact()` refuses to send while `kod_atribusi` in `config/rantaian.json` is empty.

## Consequences

- Every changeable value (limits, prices, schedule, model, fields) is in `config/` and the UI text is in `locales/`.
- The README cannot name the restaurant until permission is recorded.
- Payments made by Wallet B are labelled as such in the ledger, so the Agent Vault story is never inflated.

## Undo

Each choice is a config value or a single file; changing the track would mean a new decision record, not a code rewrite.
