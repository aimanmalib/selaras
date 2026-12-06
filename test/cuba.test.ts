// /cuba: a job that the page polls (R4 a), five runs in a row on the fake driver (R4 / H6), one with a zero budget,
// the last paid read from the ledger (R4 c), the notice from a fixed template (R6), session_limit as "try again" (R4 d)
// and the honest label of the spending rule test until Agent Vault's own refusal is in the ledger.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { binaApp, binaKonteks, type Konteks, type PilihanApp } from '../src/web/pelayan.js';
import { baris as barisLejar, tambah } from '../src/lejar/lejar.js';
import { checkCuba, loadCuba } from '../src/cuba/cuba-config.js';
import { binaNotis, type PemanduSedia } from '../src/cuba/kerja.js';
import { RalatPeti } from '../src/peti/ralat.js';
import { readJson } from '../src/config.js';
import { loadMessages } from '../src/i18n.js';

const HASH = `0x${'cd'.repeat(32)}`;
const KINI = Date.parse('2026-12-05T02:00:00Z');

let tmp: string;
let k: Konteks;
let app: FastifyInstance;

function bina(cuba: PilihanApp['cuba'] = {}): void {
  k = binaKonteks({
    folderContoh: path.join(tmp, 'contoh'),
    folderLejar: path.join(tmp, 'lejar'),
    failKelulusan: path.join(tmp, 'kelulusan', 'kelulusan.json'),
    jam: () => KINI,
    cuba,
  });
  app = binaApp(k);
}

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'selaras-cuba-'));
});

afterEach(async () => {
  await app.close();
  rmSync(tmp, { recursive: true, force: true });
});

interface Jawapan {
  id: string;
  status: string;
  pemandu: string;
  notis: { ms: string; en: string } | null;
  langkah: { id: string; keadaan: string; teks: string; pautan: string | null }[];
}

async function mula(lang = 'en'): Promise<{ code: number; id: string; tinjau: string }> {
  const r = await app.inject({ method: 'POST', url: lang === 'en' ? '/cuba' : '/ms/cuba', headers: { accept: 'application/json' } });
  const j = r.json() as { id: string; tinjau: string };
  return { code: r.statusCode, id: j.id, tinjau: j.tinjau };
}

async function sampai(tinjau: string): Promise<Jawapan> {
  for (let i = 0; i < 200; i += 1) {
    const r = await app.inject({ method: 'GET', url: tinjau });
    expect(r.statusCode).toBe(200);
    const j = r.json() as Jawapan;
    if (j.status !== 'jalan') return j;
    await new Promise((s) => setTimeout(s, 10));
  }
  throw new Error('job never ended');
}

const langkah = (j: Jawapan, id: string) => j.langkah.find((l) => l.id === id) ?? { keadaan: '', teks: '', pautan: null };

describe('POST /cuba on the fake driver', () => {
  it('five runs in a row all finish, each a new job, through the vault and the public check', async () => {
    bina();
    const ids = new Set<string>();
    for (let n = 0; n < 5; n += 1) {
      const m = await mula();
      expect(m.code).toBe(202);
      ids.add(m.id);
      const j = await sampai(m.tinjau);
      expect(j.status).toBe('siap');
      expect(j.pemandu).toBe('palsu');
      expect(langkah(j, 'vault').keadaan).toBe('ok');
      expect(langkah(j, 'vault').teks).toMatch(/black/);
      expect(langkah(j, 'verify').keadaan).toBe('ok');
      expect(j.notis?.ms.length).toBeGreaterThan(0);
    }
    expect(ids.size).toBe(5);
  });

  it('a zero budget never calls the paid read and says no paid read yet when the ledger has none', async () => {
    let panggil = 0;
    bina({ cfg: { bajet_baca_sehari: 0 }, bacaBerbayar: async () => { panggil += 1; return { masa: '2026-12-05T01:00:00Z', hash: HASH, harga: 0.005 }; } });
    const j = await sampai((await mula()).tinjau);
    expect(panggil).toBe(0);
    expect(j.status).toBe('siap');
    expect(langkah(j, 'pay').keadaan).toBe('langkau');
    expect(langkah(j, 'pay').teks).toMatch(/No paid read yet/);
    expect(j.notis?.en).not.toMatch(/0x[0-9a-f]{6}/);
    expect(j.notis?.en).not.toMatch(/\{\w+\}/);
  });

  it('pays while the daily budget lasts, then falls back to the last paid read', async () => {
    let panggil = 0;
    bina({ cfg: { bajet_baca_sehari: 0.005 }, bacaBerbayar: async () => { panggil += 1; return { masa: '2026-12-05T01:59:00Z', hash: HASH, harga: 0.005 }; } });
    const satu = await sampai((await mula()).tinjau);
    expect(langkah(satu, 'pay').keadaan).toBe('ok');
    expect(satu.notis?.en).toContain(HASH.slice(0, 10));
    const dua = await sampai((await mula()).tinjau);
    expect(panggil).toBe(1);
    expect(langkah(dua, 'pay').keadaan).toBe('langkau');
  });

  it('shows the newest mainnet paid read from the ledger with its explorer link, never a testnet one', async () => {
    tambah(path.join(tmp, 'lejar'), barisLejar('bayar', 'l1', 'contoh', { rangkaian: 'celo', hash: HASH }, new Date('2026-12-04T09:00:00Z')));
    tambah(path.join(tmp, 'lejar'), barisLejar('bayar', 'l2', 'contoh', { rangkaian: 'celo-sepolia', hash: `0x${'ef'.repeat(32)}` }, new Date('2026-12-05T01:00:00Z')));
    bina();
    const j = await sampai((await mula('ms')).tinjau);
    const bayar = langkah(j, 'pay');
    expect(bayar.teks).toContain('2026-12-04 09:00 UTC');
    expect(bayar.teks).toContain(HASH.slice(0, 10));
    expect(bayar.pautan).toBe(`https://celoscan.io/tx/${HASH}`);
    expect(j.notis?.ms).toContain(HASH.slice(0, 10));
    expect(j.notis?.ms).toContain('2026-12-04 09:00 UTC');
    expect(j.notis?.ms).not.toMatch(/\{\w+\}/);
  });

  it('labels the spending rule as configured until a refusal from Agent Vault is in the ledger', async () => {
    bina();
    const sebelum = await sampai((await mula()).tinjau);
    expect(langkah(sebelum, 'rule').keadaan).toBe('langkau');
    expect(langkah(sebelum, 'rule').teks).toMatch(/^Configured rule, not yet enforced by Agent Vault/);
    await app.close();
    tambah(path.join(tmp, 'lejar'), barisLejar('ditolak-had', 'l3', 'contoh', { kod: 'limit_reached' }, new Date('2026-12-05T01:30:00Z')));
    bina();
    const selepas = await sampai((await mula()).tinjau);
    expect(langkah(selepas, 'rule').keadaan).toBe('ok');
    expect(langkah(selepas, 'rule').pautan).toBe('/bukti#had');
  });

  it('turns session_limit into "try again", saves nothing and skips the check', async () => {
    bina({ pemandu: async () => { throw new RalatPeti('session_limit'); } });
    const j = await sampai((await mula()).tinjau);
    expect(j.status).toBe('gagal');
    expect(langkah(j, 'vault').keadaan).toBe('gagal');
    expect(langkah(j, 'vault').teks).toMatch(/Try again in \d+ seconds/);
    expect(langkah(j, 'verify').keadaan).toBe('langkau');
  });

  it('limits runs per visitor and the number going at once, from config', async () => {
    bina({ cfg: { had_kadar: { cubaan: 1, minit: 10 } } });
    expect((await mula()).code).toBe(202);
    expect((await mula()).code).toBe(429);
    await app.close();
    let lepas: () => void = () => undefined;
    const tergantung = new Promise<PemanduSedia>((_, tolak) => { lepas = () => tolak(new Error('released')); });
    bina({ cfg: { serentak_maks: 1 }, pemandu: () => tergantung });
    const m = await mula();
    expect(m.code).toBe(202);
    expect((await mula()).code).toBe(503);
    lepas();
    expect((await sampai(m.tinjau)).status).toBe('gagal');
  });

  it('ends a stuck run at had_masa_saat with the open steps marked', async () => {
    bina({ cfg: { had_masa_saat: 1 }, pemandu: () => new Promise<PemanduSedia>(() => undefined) });
    const m = await mula();
    await new Promise((s) => setTimeout(s, 1100));
    const j = await sampai(m.tinjau);
    expect(j.status).toBe('gagal');
    expect(langkah(j, 'vault').teks).toMatch(/did not finish in time/);
  });

  it('works without scripts: 303 back to the page, which shows the job and refreshes while it runs', async () => {
    bina();
    const r = await app.inject({ method: 'POST', url: '/ms/cuba' });
    expect(r.statusCode).toBe(303);
    const lokasi = String(r.headers.location);
    expect(lokasi).toMatch(/^\/ms\/cuba\?kerja=[\w-]+$/);
    await new Promise((s) => setTimeout(s, 50));
    const page = await app.inject({ method: 'GET', url: lokasi });
    expect(page.body).toContain('name="robots" content="noindex');
    expect(page.body).toContain('data-keadaan="ok"');
    expect((await app.inject({ method: 'GET', url: '/cuba/kerja/tiada' })).statusCode).toBe(404);
  });

  it('labels the fake driver on the page in both languages', async () => {
    bina();
    const en = loadMessages('en');
    const ms = loadMessages('ms');
    expect((await app.inject({ method: 'GET', url: '/cuba' })).body).toContain(en['cuba.driver_palsu']);
    expect((await app.inject({ method: 'GET', url: '/ms/cuba' })).body).toContain(ms['cuba.driver_palsu']);
  });
});

describe('config/cuba.json and the notice template', () => {
  const asal = readJson('cuba.json') as Record<string, unknown>;

  it('refuses a run longer than 60 s and an unknown driver; the env switches the driver', () => {
    expect(() => checkCuba({ ...asal, had_masa_saat: 61 })).toThrow(/60/);
    expect(() => checkCuba({ ...asal, pemandu: 'lain' })).toThrow(/pemandu/);
    expect(loadCuba(undefined, { SELARAS_CUBA_PEMANDU: 'agentvault' }).pemandu).toBe('agentvault');
    expect(() => loadCuba(undefined, { SELARAS_CUBA_PEMANDU: 'x' })).toThrow();
  });

  it('keeps both notices within the slot limit', () => {
    const mesej = { en: loadMessages('en'), ms: loadMessages('ms') };
    for (const bacaan of [null, { masa: '2026-12-05T01:00:00Z', hash: HASH }]) {
      const n = binaNotis(mesej, bacaan, '2026-12-05T02:00:00Z', 40);
      expect([...n.ms].length).toBeLessThanOrEqual(40);
      expect([...n.en].length).toBeLessThanOrEqual(40);
    }
  });
});
