# 0003 Three static mockups before the first UI, with self-hosted open fonts

Date: 2 December 2026. Status: accepted (direction choice pending with the owner).

## Context

The first slice that touches the interface (the demo shop and the dashboard shell) needs a visual direction. The product
brief fixes one ("shop ledger": warm paper, dark ink, one leaf-green accent, red only for refusals, monospace for amounts
and hashes, large approval stamps). The owner's measured taste file adds Figtree and Geist Mono, a vermilion accent and a
moving world in the hero. The two disagree on the accent colour, so the owner picks before any app UI is built.

## Decision

- Three static HTML mockups live in `docs/rupa/`, each with real product content in English and Malay
  (`?lang=ms` or the language button):
  - A, shop ledger: the brief's direction, with a canvas ledger page that writes itself behind the phone;
  - B, night street notice board: dark, a pixel shophouse row whose LED board scrolls the saved notice;
  - C, route through the vault: an isometric route from Instagram to the website where the password stops at the vault.
- Amounts shown are the configured spending rules (`config/bajet.json`, `config/sumber.json`), labelled as such; no run
  results are claimed before the ledger has them.
- Fonts are the OFL builds from Fontsource (`@fontsource-variable/figtree`, `@fontsource/geist-mono` 5.3.0), copied as
  woff2 with their licence files into `docs/rupa/fon/`. The app will self-host the same files.
- Recommended direction: A, because it is the brief's own direction (decision K21) and keeps red for refusals only.

## Consequences

The chosen mockup becomes the token source for the app, the deck and the video. The other two stay in `docs/rupa/` as a
record and are not linked from the app. Undo: delete `docs/rupa/`; nothing in `src/` depends on it.
