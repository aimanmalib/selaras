# 0002 Read Instagram posts from the posts route, not the profile route

Date: 2 December 2026. Status: accepted.

## Context

The plan was to read a shop's Instagram with one call to `instagram.profile` on buy (USD 0.005), whose catalogue entry
says it returns "recent media". Before writing the extractor we measured the real answer in the buy sandbox (Celo
Sepolia, test USDC, a sandbox wallet the CLI generated; no real money).

What we measured on 2 December 2026:

| Route | Price | Result |
|---|---|---|
| `instagram.profile` | 0.005 | 200, profile fields only: media count 0 and an empty media list, for an account that posts weekly |
| `…instagram-v1-fetch-user-posts` (by user id) | 0.005 | 200, the 12 newest posts with code, `taken_at` and caption text; one of two calls failed first with `provider_error` 502, `paymentSettled: false` |
| `…instagram-v1-fetch-user-posts-v2` | 0.005 | `provider_error` 502, not settled |
| `…instagram-v2-fetch-user-posts` (by username) | 0.007 | 200, same 12 posts |
| `tiktok.profile` | 0.005 | 200, counts only, no list of videos |

## Decision

- Posts come from `monid.instagram.tikhub.api-v1-instagram-v1-fetch-user-posts` (0.005, under the 0.006 per-payment
  rule on the Agent Vault card). It needs the numeric Instagram user id, which the profile route returns once; the id
  belongs in the site file (`config/laman/<site>.json`) when that site is added.
- The 0.007 route stays the "deeper read" the spending rule is expected to refuse (red-team review, item R5), so the rule test and
  the useful read are now different routes from the same seller.
- `config/sumber.json` names each route with its gateway path (`laluan`) and price cap, plus the post window in days
  (`tempoh_pos_hari`).
- A provider error body is named (`ralatPembekal`) and never read as "no posts". Per the buy docs, a paid call that
  ends without 2xx is not retried blindly; the receipt is checked first.
- TikTok stays off until it is needed: the profile route has no video list.
- Test fixtures in `test/fixtures/buy/` copy the field names and nesting of the real answers with invented values.
  Real captions are not stored in the repository (PRD K34).

## Fallback

If the 0.005 posts route keeps failing upstream, the 0.007 route returns the same posts; using it from wallet A would
need the per-payment rule raised above 0.007, which changes the spending-rule test and needs a new decision.
