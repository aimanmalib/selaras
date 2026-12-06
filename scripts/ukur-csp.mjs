// Counts console errors and CSP violations per page in WebKit (iPhone 13) and desktop Chromium-size WebKit,
// after scrolling the demo film into view and pressing its play button (the step ADR 0031 missed).
// Usage: node scripts/ukur-csp.mjs [base-url]
/* global document */
import { webkit, devices } from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:3417';
const muka = [['iphone13', devices['iPhone 13']], ['desktop1440', { viewport: { width: 1440, height: 900 } }], ['w320', { ...devices['iPhone 13'], viewport: { width: 320, height: 640 } }]];
const laluan = ['/', '/ms'];
const browser = await webkit.launch();
let jumlah = 0;
for (const [nama, opsyen] of muka) {
  const ctx = await browser.newContext(opsyen);
  for (const l of laluan) {
    const page = await ctx.newPage();
    const ralat = [];
    page.on('console', (m) => { if (m.type() === 'error') ralat.push(m.text()); });
    page.on('pageerror', (e) => ralat.push(String(e)));
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`));
    });
    await page.goto(base + l, { waitUntil: 'networkidle' });
    const adaFilem = await page.$('#filem');
    let main = 'tiada filem';
    if (adaFilem) {
      await page.evaluate(() => document.querySelector('#filem').scrollIntoView());
      await page.waitForTimeout(800);
      await page.click('[data-filem-main]');
      await page.waitForTimeout(2500);
      main = await page.evaluate(() => { const v = document.querySelector('[data-filem]'); return `paused=${v.paused} t=${v.currentTime.toFixed(1)} controls=${v.controls}`; });
      await page.click('[data-filem]');
      await page.waitForTimeout(500);
      main += ` | after video click paused=${await page.evaluate(() => document.querySelector('[data-filem]').paused)}`;
    }
    const lebar = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`${nama} ${l}: errors=${ralat.length} overflow=${lebar} ${main}${ralat.length ? ' :: ' + ralat.join(' | ') : ''}`);
    jumlah += ralat.length;
    // Screenshots last: Playwright injects its own <style> to hide the caret, which this policy also refuses.
    if (adaFilem && process.env.AUTOPILOT_BUKTI_DIR) {
      await page.evaluate(() => document.querySelector('[data-filem]').pause());
      await page.evaluate(() => document.querySelector('#filem').scrollIntoView());
      await page.screenshot({ path: `${process.env.AUTOPILOT_BUKTI_DIR}/filem-${nama}${l === '/' ? '' : '-ms'}.png` });
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
process.exit(jumlah ? 1 : 0);
