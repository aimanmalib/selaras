# How AI is used in Selaras

This file is part of the entry for **Agents Open for Business** (Loops House × Celo), Agent Vault track. It says plainly where AI
did the work and where a person did.

## Building the project

- The code, tests and documentation in this repository are written by an AI coding agent (Claude Code) running in my own
  automation. I set the rules it works under, hold the accounts, approve each change to a shop's website, and decide what is
  submitted. (I am Aiman Malib, the owner.)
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

## Demo video

- The narration in the demo video (`video/demo.mp4`) is an AI clone of the owner's own voice, made from the script in
  `video/skrip.json`. The video says so on screen: "Narration: an AI clone of my own voice."

## Submission text

- The submission text is drafted by the AI coding agent from the figures in the project's ledger. I decide what is submitted.

## What only the owner can do

These steps are mine, and the agent has no way to take them: creating and signing in to the accounts (Agent Vault, Loops House,
X), typing a website password into Agent Vault, asking a shop for permission, approving each website change, posting on X, and
submitting the entry.
