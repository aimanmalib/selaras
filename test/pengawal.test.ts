// Demo watch (PELAN JC6): the verdict rules, the deadline, the payment stop, and one owner warning for two failures a day.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { jalan, nilai, semakSekali, type KerjaAwam, type PengawalConfig } from '../src/cuba/pengawal.js';

const cfg: PengawalConfig = { url: 'https://demo.test', pemandu_dijangka: 'agentvault', had_saat: 90, tinjau_ms_lalai: 2000, notify: '/bin/true', tahap: 'warn' };
const langkah = (pay = 'langkau', vault = 'ok') => [
  { id: 'quote', keadaan: 'ok' },
  { id: 'pay', keadaan: pay },
  { id: 'propose', keadaan: 'ok' },
  { id: 'vault', keadaan: vault },
  { id: 'verify', keadaan: 'ok' },
  { id: 'rule', keadaan: 'langkau' },
];
const kerjaBaik = (): KerjaAwam => ({ id: 'k1', status: 'siap', pemandu: 'agentvault', langkah: langkah() });

/** A fake site: /lejar.json with `bayar` rows, POST /cuba, and the job poll answering `kerja` (or nothing). */
function tapak(o: { kerja?: () => KerjaAwam | null; postStatus?: number; bayar?: () => number }) {
  const jawab = (status: number, badan: unknown) => new Response(JSON.stringify(badan), { status, headers: { 'content-type': 'application/json' } });
  const f = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const u = String(input);
    if (u.endsWith('/lejar.json')) return jawab(200, { baris: Array.from({ length: o.bayar?.() ?? 1 }, () => ({ jenis: 'bayar' })) });
    if (u.endsWith('/cuba') && init?.method === 'POST') return jawab(o.postStatus ?? 202, { id: 'k1', tinjau: '/cuba/kerja/k1?lang=en', tinjau_ms: 2000 });
    const k = o.kerja?.() ?? null;
    return k === null ? jawab(404, { ralat: 'not found' }) : jawab(200, k);
  };
  return f as typeof fetch;
}

function jamPalsu() {
  let t = Date.parse('2026-12-07T01:00:00Z');
  return { jam: () => t, tidur: async (ms: number) => void (t += ms) };
}

describe('config/pengawal.json', () => {
  it('has every field with a usable value', () => {
    const c = JSON.parse(readFileSync('config/pengawal.json', 'utf8')) as PengawalConfig;
    expect(c.url).toMatch(/^https:\/\/[^/]+$/);
    expect(c.pemandu_dijangka).toBe('agentvault');
    expect(c.had_saat).toBeGreaterThan(0);
    expect(c.tinjau_ms_lalai).toBeGreaterThan(0);
    expect(c.notify.length).toBeGreaterThan(0);
    expect(['info', 'warn', 'critical']).toContain(c.tahap);
  });
});

describe('nilai', () => {
  it('passes a finished run on the expected driver with no payment', () => {
    expect(nilai(cfg, kerjaBaik(), 3, 3)).toEqual({ masalah: [], bayar: false });
  });
  it('names a wrong driver, a failed step, and a payment', () => {
    const k = { ...kerjaBaik(), status: 'gagal', pemandu: 'palsu', langkah: langkah('ok', 'gagal') };
    const h = nilai(cfg, k, 3, 3);
    expect(h.bayar).toBe(true);
    expect(h.masalah.join('|')).toMatch(/driver is palsu/);
    expect(h.masalah.join('|')).toMatch(/step vault failed/);
    expect(h.masalah.join('|')).toMatch(/payment/);
  });
  it('counts a new ledger payment as a payment even when the pay step was skipped', () => {
    expect(nilai(cfg, kerjaBaik(), 3, 4).bayar).toBe(true);
  });
  it('treats no job or a job still running as no answer', () => {
    expect(nilai(cfg, null, 1, 1).masalah).toEqual(['no answer within 90 s']);
    expect(nilai(cfg, { ...kerjaBaik(), status: 'jalan' }, 1, 1).masalah).toEqual(['no answer within 90 s']);
  });
});

describe('semakSekali', () => {
  it('polls until the job ends', async () => {
    let n = 0;
    const j = jamPalsu();
    const h = await semakSekali({ cfg, ...j, fetch: tapak({ kerja: () => (++n < 3 ? { ...kerjaBaik(), status: 'jalan' } : kerjaBaik()) }) });
    expect(h).toMatchObject({ ok: true, id: 'k1', saat: 6 });
  });
  it('gives up at had_saat when the job never ends', async () => {
    const j = jamPalsu();
    const h = await semakSekali({ cfg, ...j, fetch: tapak({ kerja: () => ({ ...kerjaBaik(), status: 'jalan' }) }) });
    expect(h.ok).toBe(false);
    expect(h.saat).toBe(90);
    expect(h.masalah).toEqual(['no answer within 90 s']);
  });
  it('reports a refused start', async () => {
    const h = await semakSekali({ cfg, ...jamPalsu(), fetch: tapak({ postStatus: 429 }) });
    expect(h.masalah).toEqual(['POST /cuba answered HTTP 429']);
  });
});

describe('jalan', () => {
  let tmp: string;
  beforeEach(() => {
    tmp = mkdtempSync(path.join(tmpdir(), 'pengawal-'));
  });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  it('sends exactly one warning for two failures on the same day', async () => {
    const amaran: string[] = [];
    const d = { cfg, ...jamPalsu(), fetch: tapak({ postStatus: 503 }), folderState: tmp, maklum: async (m: string) => (amaran.push(m), true) };
    expect(await jalan(d)).toBe(1);
    expect(await jalan(d)).toBe(1);
    expect(amaran).toHaveLength(1);
    expect(amaran[0]).toMatch(/HTTP 503/);
    expect(readFileSync(path.join(tmp, 'pengawal-cuba.log'), 'utf8').match(/PROBLEM/g)).toHaveLength(2);
  });

  it('stays quiet when the run is fine', async () => {
    const amaran: string[] = [];
    const d = { cfg, ...jamPalsu(), fetch: tapak({ kerja: kerjaBaik }), folderState: tmp, maklum: async (m: string) => (amaran.push(m), true) };
    expect(await jalan(d)).toBe(0);
    expect(amaran).toHaveLength(0);
  });

  it('stops for good after a run that paid', async () => {
    let bayar = 1;
    const amaran: string[] = [];
    let post = 0;
    const asas = tapak({ kerja: kerjaBaik, bayar: () => bayar++ });
    const f = (async (u: string | URL | Request, i?: RequestInit) => {
      if (i?.method === 'POST') post += 1;
      return asas(u, i);
    }) as typeof fetch;
    const d = { cfg, ...jamPalsu(), fetch: f, folderState: tmp, maklum: async (m: string) => (amaran.push(m), true) };
    expect(await jalan(d)).toBe(1);
    expect(existsSync(path.join(tmp, 'pengawal-cuba.henti'))).toBe(true);
    expect(await jalan(d)).toBe(2);
    expect(post).toBe(1);
    expect(amaran).toHaveLength(1);
    expect(amaran[0]).toMatch(/bayaran/);
  });
});
