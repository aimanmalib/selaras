# 0017 The real Agent Vault adapter, held to the same contract as the fake

Date: 5 December 2026. Status: accepted.

## Context

Until now `src/peti/` had only the fake vault (`palsu.ts`). The plan asks for the real adapter on the public SDK
(`@agentvault/playwright`, tarball at `app.agentvault.io/sdk`), kept out of the lockfile (PRD K17), with contract
tests that run without the SDK installed and do not skip.

## Decision

- `src/peti/agentvault.ts` implements the same `PetiBackend`/`Pelayar` pair as the fake. The SDK module is passed
  in. The adapter's types list only the SDK members it uses: `tokensForUrl`, `chromium.launch`, and on the page
  `goto`, `fill`, `click`, `press`, `waitForSelector`, `locator().count`, `observe`, `detectChallenge`, `screenshot`
  and `close`. `evaluate`, `snapshot`, `networkLog` and the rest are left out, so calling them does not type-check.
- Token fills go through `page.fill` with the vault token. The proxy swaps in the credential, and this process never
  sees it. Captures are kept for the evidence file only, and after a token fill the proxy returns a full blackout.
- Catalogue logins keep exact hosts only. The SDK also matches parent domains, but our session locks a token to one
  host. A login with no website matches nothing (the vendor's URL lock fails closed too). When a login has no email
  token, its username token is used instead.
- `press` in the SDK needs a selector and our `tekan` has none, so the adapter presses on the last field it filled
  or clicked (`body` before that).
- `src/peti/av-kilang.ts` builds the adapter only when `SELF_AGENT_PAY_API_KEY` is set. It imports the package named
  in `config/peti.json` (`sdk_modul`), and the proxy URL comes from the environment or `config/peti.json`. If the key
  is set but the SDK is missing or has the wrong shape, that is an error. It never falls back to the fake.
- `npm run av:pasang` (`scripts/av-pasang.sh`) downloads the tarball, prints its SHA-256 and runs
  `npm install --no-save --no-package-lock --ignore-scripts`. The SDK is BUSL-1.1, so it is not vendored.
- `npm run hidup:contoh` is the live check for the next step (P5-b). It runs a dry run, then writes the notice in both
  languages on the sample site through the vault, then checks the site's public API. Evidence files go to
  `docs/proof/sesi/` and hold counts and flags only.

## Measured

- The contract suite (`test/peti-kontrak.test.ts`) runs twice, over the fake and over the adapter. The adapter's SDK
  stand-in (`test/av-tiruan.ts`) has the recorded SDK shapes, drives the same fake site, and throws on any page member
  outside the allowed list.
- With the real SDK installed (tarball sha256 `9bf50ed8…7366`, package 0.0.1), a type check that assigns the real
  module, `SdkPage` and `SdkBrowser` to the adapter's types passes, and the factory loads it at run time.
- Sabotage on 5 December 2026: the adapter's `kira` was made to call `inputValue` and `evaluate`. Three tests turned
  red, and the change was reverted.

## Not done here

- Run assembly `bina(laman)`, `larian --laman <id>` and `undur <id>` still wait for the paid read and payment parts
  (P4b-a, P6b-a). They will use this same `Pelayar`.

## How to undo

Delete `src/peti/agentvault.ts`, `av-kilang.ts`, `hidup-*.ts` and the two scripts. Nothing else imports them yet
except `cli.ts` (`hidup-contoh`).
