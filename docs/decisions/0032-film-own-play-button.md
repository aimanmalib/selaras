# 0032 Demo film: our own play button instead of native video controls

Status: accepted, 6 Dec 2026

Menindih: the CSP measurement line in [0031](0031-hero-one-action-and-video.md).

## Context

ADR 0031 measured CSP errors on `/` without scrolling to the demo film. A review scrolled `#filem` into view and
found one console error per page in WebKit (iPhone 13 and desktop 1440):
`Refused to apply a stylesheet … style-src` (`style-src-elem`, blocked URI `inline`). WebKit draws the native
`<video controls>` bar with an inline `<style>` in its shadow tree, and the page policy is `style-src 'self'`.

## Decision

- The `<video>` has no `controls` attribute. A round button (`.filem-main`, bottom-left of the poster) plays the
  film. Clicking the playing video pauses it, and the button comes back on pause or at the end. Labels come from
  `home.film_play` / `home.film_pause` in `locales/*.json`.
- Without script the button is a plain link to the video file, so the film still opens.
- The policy stays at `style-src 'self'`. A hash for WebKit's internal stylesheet would depend on browser internals
  that can change in any release.
- `scripts/ukur-csp.mjs` does the measurement that 0031 missed. It scrolls to `#filem`, presses play, clicks the video
  to pause, and counts console errors plus `securitypolicyviolation` events on `/` and `/ms` at iPhone 13, 320 px
  and 1440 px. Screenshots are taken after the count, because Playwright injects its own `<style>` and the policy
  refuses that too.

## Measured

Local build, WebKit: 0 errors on all six page-and-size runs; the video plays (`paused=false`, `controls=false`) and
pauses on click; no horizontal overflow.

## Rollback

Revert the commit. The native controls come back, and so does the one CSP error per page.
