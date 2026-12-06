// Final review (P14): every public page in WebKit at iPhone 13 and at 320 px width, without cookies.
// Reports HTTP status, sideways overflow, console errors and CSP violations per page; exits 1 on any fault.
// Usage: node scripts/semak-akhir.mjs [base-url]
/* global document */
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
    await page.locator('body > *:visible').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    // Errors are counted first: Playwright's own screenshot injects a <style> that the page's CSP refuses.
    const bilRalat = ralat.length;
    // Sideways overflow without running page script: a full-page screenshot is as wide as the document's scroll width.
    const png = await page.screenshot({ fullPage: true });
    const skala = opsyen.deviceScaleFactor ?? 1;
    const lebar = [Math.round(png.readUInt32BE(16) / skala), opsyen.viewport.width];
    const limpah = lebar[0] > lebar[1];
    ralat.length = bilRalat;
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
