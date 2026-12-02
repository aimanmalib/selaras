# How AI is used in Selaras

This file is part of the entry for **Agents Open for Business** (Loops House × Celo), Agent Vault track. It says plainly where AI
did the work and where a person did.

## Building the project

- The code, tests and documentation in this repository are written by an AI coding agent (Claude Code), working under the
  instructions of the owner, Aiman Malib, who reviews the result.
- The code was written new during the hackathon, from 2 December 2026. No code was copied from other projects. Libraries are
  ordinary dependencies listed in `package.json`.

## Inside the product

- A language model (a Claude Haiku-class model, set in `config/model.json`) has one job: it reads an Instagram caption the shop
  posted and pulls out a candidate notice (kind, date, short reason, and the exact words it relied on).
- The model never decides and never writes to a website. Code checks every candidate: the quoted words must appear in the caption,
  and the date must be real, not in the past, and at most 60 days ahead. The notice text comes from templates in `locales/`, not
  from the model.
- The shop owner approves every change before the agent signs in to the website. The agent signs in through Agent Vault and never
  sees the password.
- Runs on the demo shop ("Warung Contoh") do not call the model at all. They use fixed templates.
- The code caps model calls at 40 a day (`config/model.json`).

## Video, slides and submission text

- The narration in the demo video is an AI clone of the owner's own voice, made with the owner's consent. The video says so.
- The submission text is drafted by AI from the figures in the project's ledger and checked by the owner before it is sent.

## What the owner does

The owner creates and signs in to the accounts (Agent Vault, Loops House, X), types the website password into Agent Vault, agrees
the work with the restaurant, approves each website change, posts on X, and decides when to submit.
