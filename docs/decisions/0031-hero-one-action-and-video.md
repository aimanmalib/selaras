# 0031: One filled action in the hero, the demo video on the page, shop-voice notices

Date: 6 December 2026

## Context

Judges land on `/` with three things competing in the hero: two buttons (demo shop, spending rules) and a video link that
opened the raw file. The `/cuba` run, which is the fastest way to see the product work, was only in the top navigation.
The notice a `/cuba` run writes to the demo shop read like a log line ("Selaras checked Instagram for this shop…"), not
like something a shop would pin on its site. JURI-P2 §8 also reported CSP `style-src` errors in WebKit.

## Decision

- The hero has one filled button, "Try one run" (`home.cta_try`), to `/cuba` or `/ms/cuba`. Demo shop, spending rules and
  the video become plain links under it.
- When `papan.video_url` in `config/web.json` is a direct `.mp4`/`.webm` file, `/` embeds it in a `<video>` section
  (`#filem`, `preload="none"`, poster `public/brand/video-poster.jpg` = frame at 1.2 s of `video/demo.mp4`) and the page
  policy adds that URL's origin as the only extra `media-src`. A YouTube link keeps the old plain link and no embed.
- The `/cuba` notice templates (`cuba.notice_paid`, `cuba.notice_none` in `locales/*.json`) are written in the shop's
  voice. They still say only what the run did: a paid read with its hash, or that no post was read. No shop news is
  invented. Both stay under the 140-character slot limit.
- CSP errors: measured again in WebKit iPhone 13 on `/`, `/ms`, `/lejar`, `/bukti`, `/cuba` (with one run) and `/contoh`,
  with a `securitypolicyviolation` listener: 0 before and after this change, so nothing is changed for them.
  Correction: this was measured without scrolling to the film. The native video controls add one error per page;
  see [0032](0032-film-own-play-button.md).

## Rollback

Revert the commit. The video URL can also be set back to a YouTube link in `config/web.json`; the embed then disappears.
