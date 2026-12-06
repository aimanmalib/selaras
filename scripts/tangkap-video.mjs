// Captures the extra still the demo video needs from the LIVE site (Chromium 1440 px, light, full page):
//   video/assets/contoh-desktop.png  the sample shop's public page, with the notice the recorded vault session saved
// Celoscan is not captured: it answers headless browsers with a bot check (6 Dec 2026), so the video shows the ledger row
// and `npm run verify` reading the same transaction from Celo mainnet instead.
// Usage: node scripts/tangkap-video.mjs [base] [out]
/* global document */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'https://selaras.sasateguh.com';
const out = process.argv[3] ?? 'video/assets';

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const page = await ctx.newPage();
  await page.goto(`${base}/contoh`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.screenshot({ path: `${out}/contoh-desktop.png`, fullPage: true });
  console.log(`wrote ${out}/contoh-desktop.png`);
} finally {
  await browser.close();
}
