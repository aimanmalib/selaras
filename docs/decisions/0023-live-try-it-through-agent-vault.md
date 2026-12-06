# 0023: Live try-it runs go through the real Agent Vault

Date: 2026-12-06 · Status: accepted

## Context

Decision 0019 built `/cuba` as a polled job with two drivers: `palsu` (a labelled fake) and `agentvault` (the real
adapter from decision 0017). The live demo ran the fake because the container had neither the SDK nor a key. With
the Agent Vault key on the host (`~/.config/selaras/av.env`) and the first live session recorded (P5-b), `/cuba` can
run the real vault.

Two problems showed up before switching:

1. The SDK is not in `package-lock.json` (decision 0017: its tarball URL has no version), so `npm ci` in the image
   never installs it.
2. The demo shop counted every sign-in, successful or not, against its 5-per-10-minutes limit. Agent Vault signs in
   from one proxy address for every run, so the sixth run in ten minutes, from any visitor, would have been locked out.

## Decision

- `deploy/Dockerfile` takes `ARG AV_SDK=0`. With `AV_SDK=1` it downloads the tarball (`scripts/av-muat.mjs`, prints
  the SHA-256; `AV_SDK_SHA256` pins it when set), installs it in `/opt/av` and links it into `node_modules`, so the
  locked app tree is untouched. The build fails if the module does not load.
- `deploy/deploy.sh` passes `AV_SDK=1` and runs the live container with `--env-file ~/.config/selaras/av.env` and
  `SELARAS_CUBA_PEMANDU=agentvault` only when that file is readable. The key never enters the image, the repo or a log.
  The probe container still runs without a network and without the key. Without the file, the deploy is the same as
  before (fake driver).
- The demo shop's sign-in limit counts failed attempts only (`HadKadar.tersekat` + `catat`). A visitor still gets five
  wrong passwords per ten minutes; a correct password no longer uses the allowance. Try-it runs keep their own limit
  (`config/cuba.json` `had_kadar`, every run counts).
- Fresh paid reads in `/cuba` stay off (`bajet_baca_sehari` 0, `bacaBerbayar` null) until the payment path runs on
  mainnet (P4b-b). Each run says "No paid read yet" or shows the last mainnet payment from the ledger.

## Rollback

Remove or rename `~/.config/selaras/av.env` and run `bash deploy/deploy.sh`: the image is built without the SDK and
`/cuba` goes back to the labelled fake. `bash deploy/deploy.sh --undur` returns to the previous image.
