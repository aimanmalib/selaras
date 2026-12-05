# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository
(**Security → Report a vulnerability**). You should get a reply within seven days.

## What matters most here

- The agent must never see a website password or a card number. Agent Vault fills them; the driver refuses page scripts, field
  reads, the clipboard and screenshots after a vault fill.
- No secret may reach the repository, the ledger, a log or a model prompt.
- Spending must stay inside the limits set on the Agent Vault agent card.

A report that shows any of these failing is the most useful kind.

## Supported versions

Only the latest commit on `main` and the deployed demo at <https://selaras.sasateguh.com> are supported.
