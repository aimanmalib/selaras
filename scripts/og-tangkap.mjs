// Captures the social preview card (public/og.png) from the real home page: 1200 x 630, light theme.
// Usage: node scripts/og-tangkap.mjs [url] [out]   (default https://selaras.sasateguh.com/ → public/og.png)
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'https://selaras.sasateguh.com/';
const out = process.argv[3] ?? 'public/og.png';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction('document.fonts.status === "loaded"');
  await page.screenshot({ path: out, type: 'png' });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
