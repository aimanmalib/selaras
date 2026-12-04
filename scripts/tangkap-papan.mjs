// Dashboard screenshots for docs/screens (P9): WebKit iPhone 13, Chromium 320 px and desktop. Reads the real ledger
// folder when present (otherwise the labelled sample) and checks horizontal overflow on every page, menus open after a scroll.
// Run after `npm run build`: node scripts/tangkap-papan.mjs [out-folder]
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, devices, webkit } from '@playwright/test';
import { binaApp, binaKonteks } from '../dist/web/pelayan.js';
import { ciptaKelulusan } from '../dist/ejen/kelulusan.js';

const keluar = path.resolve(process.argv[2] || 'docs/screens');
mkdirSync(keluar, { recursive: true });
const tmp = mkdtempSync(path.join(tmpdir(), 'selaras-papan-shot-'));
const k = binaKonteks({ folderContoh: path.join(tmp, 'contoh'), failKelulusan: path.join(tmp, 'kelulusan.json') });
// The approval page needs a pending approval; this one is for the demo shop and never leaves the temp folder.
const { token } = ciptaKelulusan(k.kelulusan, { id: 'shot', laman: 'contoh', slot: 'notice', teks: { ms: 'Tutup Jumaat 11 Dis: majlis keluarga', en: 'Closed Fri 11 Dec: family event' }, sumber: 'demo' }, new Date(), 1);
const app = binaApp(k);
await app.listen({ port: 3421, host: '127.0.0.1' });
const asas = 'http://localhost:3421';
const muka = [['lejar', '/lejar'], ['lejar-ms', '/ms/lejar'], ['bukti', '/bukti'], ['bukti-ms', '/ms/bukti'], ['cuba', '/cuba'], ['lulus', `/lulus/${token}`]];
const laporan = [];
async function jalan(nama, jenis, opt) {
  const b = await jenis.launch();
  const p = await (await b.newContext(opt)).newPage();
  for (const [n, u] of muka) {
    const r = await p.goto(asas + u);
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => window.scrollTo(0, 400));
    const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    laporan.push({ nama, n, status: r.status(), sw, cw, ok: sw <= cw && r.status() === 200 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: path.join(keluar, `${n}-${nama}.png`), fullPage: true });
  }
  await b.close();
}
try {
  await jalan('iphone13', webkit, { ...devices['iPhone 13'] });
  await jalan('320', chromium, { viewport: { width: 320, height: 700 } });
  await jalan('desktop', chromium, { viewport: { width: 1440, height: 900 } });
} finally {
  await app.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(JSON.stringify(laporan));
process.exit(laporan.every((l) => l.ok) ? 0 : 1);
