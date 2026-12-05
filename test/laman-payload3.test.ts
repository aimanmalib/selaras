// payload3-global adapter over a synthetic Payload admin (P7-a, PRD §5.4, K14, red-team KR4): config rules, the dry
// run, BM and EN as two full saves, and the fallback trap that a partial EN save falls into.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkLaman, loadPeti, type Laman } from '../src/config.js';
import { larianKering, tulisSlot } from '../src/laman/pandu.js';
import type { MedanBahasa, PanduLaman } from '../src/laman/pandu-jenis.js';
import { bacaAwamSlot, masalahPayload3 } from '../src/laman/payload3.js';
import { buatPeti } from '../src/peti/sesi.js';
import { PayloadTiruan, type PilihanTiruan } from './fixtures/payload3-tiruan.js';

const FAIL = path.join(import.meta.dirname, 'fixtures/laman/payload3-ujian.json');
const mentah = (): Record<string, unknown> => JSON.parse(readFileSync(FAIL, 'utf8')) as Record<string, unknown>;
const laman: Laman = checkLaman(mentah(), 'payload3-ujian.json');
const pandu = laman.pandu as PanduLaman;
const AWAL = { ms: { notice: 'Notis lama' }, en: { notice: 'Old notice' } };

function sedia(o: Partial<PilihanTiruan> = {}) {
  const t = new PayloadTiruan({ pandu, lalai: 'ms', awal: AWAL, kelayakan: { emel: 'ejen@kedai.test', kata_laluan: 'sintetik-bukan-rahsia' }, ...o });
  return { t, peti: buatPeti(t, { tungguMs: loadPeti().tunggu_ms }), awam: () => bacaAwamSlot(pandu, 'notice', async (u) => t.api(u)) };
}

function notis(p: PanduLaman): Record<string, MedanBahasa> {
  return p.medan.notice as Record<string, MedanBahasa>;
}

function medan(p: PanduLaman, kod: string): MedanBahasa {
  return notis(p)[kod] as MedanBahasa;
}

function api(p: PanduLaman): Record<string, string> {
  return p.api_bahasa as Record<string, string>;
}

function ubahPandu(f: (p: PanduLaman) => void): string[] {
  const p = structuredClone(pandu);
  f(p);
  return masalahPayload3(p);
}

describe('payload3-global config', () => {
  it('the synthetic site loads and names no real site', () => {
    expect(laman.jenis).toBe('payload3-global');
    expect(masalahPayload3(pandu)).toEqual([]);
    expect(new URL(pandu.asas).hostname.endsWith('.invalid')).toBe(true);
  });

  it('refuses BM and EN on one page (one save would leave EN to the fallback)', () => {
    expect(ubahPandu((p) => (medan(p, 'en').laluan = '/admin/globals/settings')).join()).toMatch(/own page/);
  });

  it('refuses an EN page without ?locale=en and EN first', () => {
    expect(ubahPandu((p) => (medan(p, 'en').laluan = '/admin/globals/settings?x=1')).join()).toMatch(/locale=en/);
    const terbalik = ubahPandu((p) => {
      p.medan.notice = { en: medan(p, 'en'), ms: medan(p, 'ms') };
    });
    expect(terbalik.join()).toMatch(/default locale/);
  });

  it('refuses an EN check that would accept the copied BM value', () => {
    expect(ubahPandu((p) => (api(p).en = '/api/globals/settings?locale=en&depth=0')).join()).toMatch(/fallback-locale=none/);
    expect(ubahPandu((p) => delete p.api_bahasa).join()).toMatch(/api_bahasa/);
  });

  it('config loading stops on the same mistakes, and on an unknown site kind', () => {
    const satuHalaman = mentah();
    medan(satuHalaman.pandu as PanduLaman, 'en').laluan = '/admin/globals/settings';
    expect(() => checkLaman(satuHalaman, 'x.json')).toThrow(/own page/);
    expect(() => checkLaman({ ...mentah(), jenis: 'wordpress' }, 'x.json')).toThrow(/jenis must be/);
  });
});

describe('dry run on the synthetic Payload admin (K14)', () => {
  it('opens both locale pages and the tab, counts every selector once, fills and saves nothing', async () => {
    const { t, peti } = sedia();
    const h = await larianKering(peti, pandu);
    expect(h.ok).toBe(true);
    expect(Object.keys(h.kiraan).sort()).toEqual([pandu.tab, '#field-notice', pandu.simpan].sort());
    expect(t.panggilan).toContain('pergi /admin/globals/settings?locale=en');
    expect(t.panggilan.filter((c) => c.startsWith('isi ') || c === `klik ${pandu.simpan}`)).toEqual([]);
    expect(t.simpanan).toEqual([]);
    expect(t.dok).toEqual(AWAL);
    expect([...t.hos]).toEqual([new URL(pandu.asas).host]);
    expect(t.percubaanLogMasuk).toHaveLength(1);
  });

  it('a wrong tab selector fails the dry run with count 0', async () => {
    const salah = { ...pandu, tab: 'button:has-text("Opening hours")' };
    const t = new PayloadTiruan({ pandu, lalai: 'ms', awal: AWAL, kelayakan: { emel: 'e@k.test', kata_laluan: 'k' } });
    const h = await larianKering(buatPeti(t, { tungguMs: loadPeti().tunggu_ms }), salah);
    expect(h.ok).toBe(false);
    expect(h.kiraan[salah.tab]).toBe(0);
  });
});

describe('writing the notice (BM, then EN, two full saves)', () => {
  const baru = { ms: 'Tutup Isnin ini: kenduri keluarga', en: 'Closed this Monday: family feast' };

  it('saves BM on the default page, then EN on ?locale=en, and the public API shows each with no fallback', async () => {
    const { t, peti, awam } = sedia();
    const h = await tulisSlot(peti, pandu, 'notice', baru, 120);
    expect(h.ok).toBe(true);
    expect(t.simpanan).toEqual(['ms', 'en']);
    expect(await awam()).toEqual(baru);
    expect(h.rekod.buta).toBe(true);
  });

  it('clearing writes an empty string in both languages', async () => {
    const { peti, awam } = sedia();
    expect((await tulisSlot(peti, pandu, 'notice', { ms: '', en: '' }, 120)).ok).toBe(true);
    expect(await awam()).toEqual({ ms: '', en: '' });
  });

  it('the trap is real: a partial EN save stores the BM text, and only fallback-locale=none shows it', async () => {
    const { t, peti, awam } = sedia({ awal: { ms: { notice: 'Notis lama' }, en: {} } });
    const h = await tulisSlot(peti, pandu, 'notice', baru, 120);
    expect(h.ok).toBe(true);
    // Fresh EN locale: the form opened with the BM fallback; a lost fill means the save copied BM into EN.
    const t2 = new PayloadTiruan({ pandu, lalai: 'ms', awal: { ms: { notice: 'Notis lama' }, en: {} }, kelayakan: t.o.kelayakan, isiHilangSekali: true });
    expect((await tulisSlot(buatPeti(t2, { tungguMs: loadPeti().tunggu_ms }), pandu, 'notice', baru, 120)).ok).toBe(true);
    expect(t2.dok.en?.notice).toBe(baru.ms);
    expect(await bacaAwamSlot(pandu, 'notice', async (u) => t2.api(u))).toEqual({ ms: baru.ms, en: baru.ms });
    expect(await awam()).toEqual(baru);
  });

  it('a text over the slot limit is refused before any session opens', async () => {
    const { t, peti } = sedia();
    await expect(tulisSlot(peti, pandu, 'notice', { ms: 'x'.repeat(121), en: 'y' }, 120)).rejects.toThrow('teks_terlalu_panjang');
    expect(t.panggilan).toEqual([]);
  });
});

describe('public read without per-language paths', () => {
  it('reads { slot: { ms, en } } from one call, missing values as empty', async () => {
    const satu = { ...pandu, api_awam: '/api/tetapan' };
    delete satu.api_bahasa;
    const url: string[] = [];
    const v = await bacaAwamSlot(satu, 'notice', async (u) => (url.push(u), { notice: { ms: 'a' } }));
    expect(v).toEqual({ ms: 'a', en: '' });
    expect(url).toEqual(['https://kedai-ujian.invalid/api/tetapan']);
  });
});
