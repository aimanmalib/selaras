# 0022 Home-page judge sections: proof strip, FAQ, honest notes and a hidden video slot

Date: 5 December 2026. Status: accepted.

## Context

Round-one judging (JB5) asked for the home page to answer what a judge looks for, in story order, without a new page and
without claiming anything that has no evidence yet: a proof strip for the six track requirements, five questions
(why not an API key, what the agent sees, who approves, what it costs, what happens when Agent Vault refuses), honest
limits, and a link to the demo video once the video exists.

## Decision

- The proof strip uses the same evidence rules as `/bukti`. `barisBukti(k)` in `src/web/papan.ts` computes every row once
  for both pages, and `jalurBukti(k)` keeps the track rows T1–T6. Each item links to `/bukti#<id>` (the proof table rows
  now carry that id). A row with no evidence reads "Not yet recorded". Sample ledger rows never count.
- FAQ answers are written in `locales/*.json` with `{name}` placeholders. The page fills them from config: the read
  price from `config/sumber.json`, card limits from `config/bajet.json`, link lifetime from `config/saluran.json`, and
  model calls a day from `config/model.json`. Templates get a `tf(key, values)` helper next to `t(key)`.
- The questions are native `<details>` elements, so they work without script and with the keyboard.
- Honest notes repeat only statements the README already backs. The fake-driver note shows only while `config/cuba.json`
  runs the fake driver.
- `config/web.json` `papan.video_url` is empty until the video is on YouTube. Empty hides the link. The config check
  accepts only an empty value or an https link.
- The visual language stays with the approved ledger direction (A): ruled lines, not cards; stamps only for recorded proof.

## Consequences

The strip and the proof page cannot disagree. Changing a price or limit in config changes the FAQ with no code change.
Turning on the video link means setting one config value. To roll back, revert the commit; nothing else depends on these
sections.
