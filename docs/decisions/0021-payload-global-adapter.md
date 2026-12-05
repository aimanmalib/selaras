# 0021 Payload 3 global adapter: one full save per locale, checked with fallback-locale=none

Date: 5 December 2026. Status: accepted.

## Context

The real website (PRD §5.4) is a Payload 3 site whose settings are a localised global. Payload edits a global one
locale at a time: the default locale on `/admin/globals/<slug>`, every other locale on the same page with
`?locale=<code>`. The site uses localisation `fallback: true`, so a locale with no value of its own is shown in the
form with the default locale's text, and a save stores whatever the form holds. A partial English save therefore
copies the Malay notice into English, and the public API with fallback on would still look right. The adapter has to
be built and tested before the shop owner agrees (S2), so no request may go to that site, and no site name or URL may
appear in code.

## Decision

- `jenis: "payload3-global"` in `config/laman/<id>.json` runs on the existing vault driver (`src/laman/pandu.ts`:
  one login attempt, dry run, write). `src/laman/payload3.ts` adds only what Payload needs:
  - `masalahPayload3` (called when config loads) refuses a block where two languages share one page, where the first
    language's page carries `?locale=`, where a later language's page lacks `?locale=<code>`, or where a non-default
    language is checked without `fallback-locale=none`.
  - `bacaAwamSlot` reads the public API per language from `pandu.api_bahasa` (one locale per call, `null` = no value
    of its own = empty). Sites without `api_bahasa` keep the single `{ slot: { ms, en } }` read.
- `checkLaman` now only accepts `contoh` and `payload3-global`.
- The order is: sign in, open the default page, open the tab, fill, save, wait for the success marker, then the
  `?locale=en` page, tab, fill, save, marker. The roll-back (K15) is the run's own one (`src/ejen/larian.ts`), which
  now sees the English value Payload really stored.
- The real site's config stays in `dalaman/` (not tracked) until the owner confirms the shop's consent (S2). Tests use
  `test/fixtures/laman/payload3-ujian.json` on a `.invalid` host and `test/fixtures/payload3-tiruan.ts`, a synthetic
  Payload admin and REST API that copies the fallback behaviour.

## Consequences

- A wrong tab or field selector shows up as a count of 0 in the dry run, and is fixed in the config file.
- Sabotage check: making the adapter skip the English fill turns 7 tests red (the run then reads English from the
  API as the Malay text or the stale English text and rolls back).
- Way back: delete the `payload3-global` branch in `checkLaman` and the file `src/laman/payload3.ts`; the sample shop
  does not use either.
