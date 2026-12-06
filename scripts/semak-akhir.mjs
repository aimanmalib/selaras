// Final review (P14): every public page in WebKit at iPhone 13 and at 320 px width, without cookies.
// Reports HTTP status, horizontal overflow, console errors and CSP violations per page; exits 1 on any fault.
// Usage: node scripts/semak-akhir.mjs [base-url]
/* global document, window */
import { webkit, devices } from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:3417';
const muka = [['iphone13', devices['iPhone 13']], ['w320', { ...devices['iPhone 13'], viewport: { width: 320, height: 640 } }]];
const laluan = ['/', '/ms', '/cuba', '/ms/cuba', '/bukti', '/ms/bukti', '/lejar', '/ms/lejar'];
const browser = await webkit.launch();
let salah = 0;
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
    const jawapan = await page.goto(base + l, { waitUntil: 'networkidle' });
    const kod = jawapan?.status() ?? 0;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const lebar = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    const limpah = lebar[0] > lebar[1];
    const gagal = kod !== 200 || limpah || ralat.length > 0;
    if (gagal) salah += 1;
    console.log(`${gagal ? 'FAIL' : 'PASS'} ${nama} ${l} http=${kod} width=${lebar[0]}/${lebar[1]} errors=${ralat.length}${ralat.length ? ' ' + ralat.join(' | ') : ''}`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(`faults ${salah}`);
process.exit(salah ? 1 : 0);
