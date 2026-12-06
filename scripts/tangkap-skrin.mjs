// Re-captures docs/screens/* from the LIVE site: WebKit iPhone 13 and Chromium 1440 px, light theme. The /cuba shots press
// "Run it on the demo shop" once (the demo shop is ours; the page buys no new read) and wait for the run to finish.
// Each page is also checked for horizontal overflow. Usage: node scripts/tangkap-skrin.mjs [base] [out]
/* global document */
import { chromium, devices, webkit } from '@playwright/test';

const base = process.argv[2] ?? 'https://selaras.sasateguh.com';
const out = process.argv[3] ?? 'docs/screens';
const pages = [
  ['utama', '/'], ['lejar', '/lejar'], ['lejar-ms', '/ms/lejar'], ['lejar-testnet', '/lejar?rangkaian=testnet'], ['bukti', '/bukti'],
];
const set = [
  ['iphone13', webkit, { ...devices['iPhone 13'], colorScheme: 'light' }, ['utama', 'lejar', 'lejar-ms', 'lejar-testnet', 'bukti', 'cuba']],
  ['desktop', chromium, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, ['utama', 'lejar', 'bukti', 'cuba']],
];
let bad = 0;
for (const [tag, engine, ctxOpts, names] of set) {
  const browser = await engine.launch();
  try {
    const ctx = await browser.newContext(ctxOpts);
    for (const name of names) {
      const page = await ctx.newPage();
      if (name === 'cuba') {
        await page.goto(`${base}/cuba`, { waitUntil: 'networkidle' });
        // A run belongs to the browser that started it, so each device presses the button once.
        await page.click('[data-cuba-butang]');
        await page.waitForFunction(() => {
          const f = document.querySelector('[data-cuba]');
          const t = f.querySelector('[data-status]').textContent.trim();
          return t !== '' && t !== f.getAttribute('data-t-jalan');
        }, null, { timeout: 120_000 });
      } else {
        await page.goto(base + pages.find((p) => p[0] === name)[1], { waitUntil: 'networkidle' });
      }
      await page.waitForFunction(() => document.fonts.status === 'loaded');
      await page.waitForTimeout(800);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (sw > cw) bad += 1;
      const file = `${out}/${name}-${tag}.png`;
      await page.screenshot({ path: file, fullPage: true });
      console.log(`${file} scroll ${sw}/${cw} ${sw > cw ? 'OVERFLOW' : 'ok'}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
process.exit(bad ? 1 : 0);
