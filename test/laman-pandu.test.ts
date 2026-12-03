// Site adapter over the fake vault: dry run (K14), one write, one login attempt per run, named stops.
import { describe, expect, it } from 'vitest';
import { loadLaman, loadPeti } from '../src/config.js';
import { larianKering, tulisSlot, RalatLaman } from '../src/laman/pandu.js';
import { masalahPandu, type PanduLaman } from '../src/laman/pandu-jenis.js';
import { PetiPalsu, type PilihanPalsu } from '../src/peti/palsu.js';
import { buatPeti } from '../src/peti/sesi.js';

function ada<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('expected a value');
  return v;
}

const laman = loadLaman('contoh');
const pandu = laman.pandu as PanduLaman;
const panjang = ada(laman.slot.notice).panjang_maks;
const kelayakan = { emel: 'ejen@contoh.test', kata_laluan: 'sintetik-bukan-rahsia' };

function sedia(opsyen: Partial<PilihanPalsu> = {}) {
  const palsu = new PetiPalsu({ pandu, kelayakan, ...opsyen });
  return { palsu, peti: buatPeti(palsu, { tungguMs: loadPeti().tunggu_ms }) };
}

describe('dry run', () => {
  it('counts every selector once, fills nothing and saves nothing', async () => {
    const { palsu, peti } = sedia();
    const hasil = await larianKering(peti, pandu);
    expect(hasil.ok).toBe(true);
    expect(Object.values(hasil.kiraan).every((n) => n === 1)).toBe(true);
    expect(hasil.kiraan).toHaveProperty(pandu.simpan);
    expect(palsu.panggilan.filter((c) => c.startsWith('isi ') || c === `klik ${pandu.simpan}`)).toEqual([]);
    expect(palsu.tetapanAwam()).toEqual({});
    expect(hasil.rekod.tangkapan.sebelum?.hitam).toBe(false);
    expect(hasil.rekod.tangkapan.selepas?.hitam).toBe(true);
    expect(palsu.sesiTerbuka).toBe(0);
  });

  it('fails when a configured selector is wrong', async () => {
    const { peti } = sedia({ pandu: { ...pandu } });
    const salah: PanduLaman = { ...pandu, simpan: '#tiada-butang' };
    const hasil = await larianKering(peti, salah);
    expect(hasil.ok).toBe(false);
    expect(hasil.kiraan['#tiada-butang']).toBe(0);
  });
});

describe('write', () => {
  it('writes both languages and the public settings change', async () => {
    const { palsu, peti } = sedia();
    const hasil = await tulisSlot(peti, pandu, 'notice', { ms: 'Tutup Jumaat ini kerana cuti keluarga', en: 'Closed this Friday for a family holiday' }, panjang);
    expect(hasil).toMatchObject({ ok: true, kod_ralat: null });
    expect(palsu.tetapanAwam()).toEqual({ notice: { ms: 'Tutup Jumaat ini kerana cuti keluarga', en: 'Closed this Friday for a family holiday' } });
    expect(hasil.rekod.isian).toEqual({ token_log_masuk: 2, teks_biasa: 2 });
  });

  it('an empty string clears the notice', async () => {
    const { palsu, peti } = sedia();
    await tulisSlot(peti, pandu, 'notice', { ms: '', en: '' }, panjang);
    expect(palsu.tetapanAwam()).toEqual({ notice: { ms: '', en: '' } });
  });

  it('refuses text over the slot limit before opening a session', async () => {
    const { palsu, peti } = sedia();
    await expect(tulisSlot(peti, pandu, 'notice', { ms: 'x'.repeat(panjang + 1) }, panjang)).rejects.toBeInstanceOf(RalatLaman);
    expect(palsu.panggilan).toEqual([]);
  });
});

describe('named stops', () => {
  it('a wrong saved password: one login attempt, then stop', async () => {
    const { palsu, peti } = sedia({ tokenSalah: true });
    const hasil = await tulisSlot(peti, pandu, 'notice', { ms: 'a', en: 'b' }, panjang);
    expect(hasil).toMatchObject({ ok: false, kod_ralat: 'log_masuk_gagal' });
    expect(palsu.percubaanLogMasuk).toHaveLength(1);
    expect(palsu.tetapanAwam()).toEqual({});
  });

  it('a login saved without an Email field stops before any fill (red-team note KR4 a)', async () => {
    const { palsu, peti } = sedia({ tanpaTokenEmel: true });
    const hasil = await larianKering(peti, pandu);
    expect(hasil).toMatchObject({ ok: false, kod_ralat: 'tiada_token_emel' });
    expect(palsu.panggilan).toEqual([]);
  });

  it('a bot check stops the run with no bypass', async () => {
    const { palsu, peti } = sedia({ cabaran: true });
    const hasil = await larianKering(peti, pandu);
    expect(hasil).toMatchObject({ ok: false, kod_ralat: 'challenge_required' });
    expect(palsu.percubaanLogMasuk).toHaveLength(0);
  });

  it('a third session at once is session_limit, and sessions are always closed', async () => {
    const { palsu, peti } = sedia({ sesiMaks: 2 });
    const a = await peti.buka();
    const b = await peti.buka();
    await expect(peti.buka()).rejects.toMatchObject({ kod: 'session_limit', tindakan: 'cuba_kemudian' });
    await a.tutup();
    await b.tutup();
    expect(palsu.sesiTerbuka).toBe(0);
  });
});

describe('config check', () => {
  it('the sample site block is valid', () => {
    expect(masalahPandu(pandu)).toEqual([]);
  });

  it('rejects selectors the blind session would refuse, and non-https bases', () => {
    const buruk = { ...pandu, asas: 'http://x.test', simpan: 'button:has-text("Save 2")' };
    const masalah = masalahPandu(buruk);
    expect(masalah.join('\n')).toMatch(/https/);
    expect(masalah.join('\n')).toMatch(/refused once the session is blind/);
  });
});
