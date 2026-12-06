// Five try-it runs in a row against the live demo, one after the other, saved as proof (PELAN P6b-b, R4).
// Each run is started with POST /cuba and polled at the interval the server returns; nothing here reads a field value
// or sees a credential: the job JSON is what any visitor's page polls.
//   node scripts/cuba-berturut.mjs [--url https://selaras.sasateguh.com] [--n 5] [--out docs/proof/cuba/berturut.json]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (nama, lalai) => {
  const i = process.argv.indexOf(`--${nama}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : lalai;
};
const url = arg('url', 'https://selaras.sasateguh.com').replace(/\/$/, '');
const n = Number(arg('n', '5'));
const keluar = arg('out', 'docs/proof/cuba/berturut.json');
const hadMs = Number(arg('had-ms', '70000'));

async function satu() {
  const mula = Date.now();
  const r = await fetch(`${url}/cuba`, { method: 'POST', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  const masuk = await r.json().catch(() => ({}));
  if (r.status !== 202) return { http: r.status, ralat: masuk.ralat ?? null, saat: (Date.now() - mula) / 1000 };
  let kerja = null;
  let tinjauan = 0;
  let paling_lama_ms = 0;
  while (Date.now() - mula < hadMs) {
    await new Promise((s) => setTimeout(s, masuk.tinjau_ms));
    const t0 = Date.now();
    const j = await fetch(`${url}${masuk.tinjau}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    paling_lama_ms = Math.max(paling_lama_ms, Date.now() - t0);
    tinjauan += 1;
    kerja = await j.json();
    if (kerja.status !== 'jalan') break;
  }
  return { http: 202, tinjauan, permintaan_paling_lama_ms: paling_lama_ms, saat: (Date.now() - mula) / 1000, kerja };
}

const larian = [];
for (let i = 0; i < n; i++) {
  const h = await satu();
  larian.push(h);
  console.log(`[${i + 1}/${n}] http ${h.http} ${h.kerja?.status ?? h.ralat ?? ''} ${h.saat.toFixed(1)} s`);
}
const ok = larian.filter((l) => l.kerja?.status === 'siap').length;
const bajet = JSON.parse(readFileSync('config/cuba.json', 'utf8')).bajet_baca_sehari;
const bukti = { url, masa: new Date().toISOString(), larian_n: n, siap: ok, bajet_baca_sehari: bajet, larian };
mkdirSync(path.dirname(keluar), { recursive: true });
writeFileSync(keluar, JSON.stringify(bukti, null, 2) + '\n');
console.log(`${ok}/${n} runs finished ok → ${keluar}`);
process.exit(ok === n ? 0 : 1);
