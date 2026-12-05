#!/usr/bin/env bash
# Install the Agent Vault SDK next to the app, outside package-lock.json (PRD K17, decision 0017).
# The tarball URL has no version and changes when Agent Vault ships a build, so pinning it in the lockfile would break
# `npm ci` for everyone else. The SHA-256 of what was installed is printed so a run can say which build it used.
set -euo pipefail
URL="${AV_SDK_URL:-https://app.agentvault.io/sdk/agentvault-playwright.tgz}"
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --proto '=https' -o "$tmp/agentvault-playwright.tgz" "$URL"
sha256sum "$tmp/agentvault-playwright.tgz" | cut -d' ' -f1 | sed 's/^/sdk sha256 /'
npm install --no-save --no-package-lock --ignore-scripts "$tmp/agentvault-playwright.tgz"
node -e "import('@agentvault/playwright').then((m) => { if (typeof m.tokensForUrl !== 'function') process.exit(1); console.log('sdk ok'); })"
