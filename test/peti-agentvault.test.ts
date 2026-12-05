// The real Agent Vault adapter (decision 0017) over an SDK stand-in. The shared promises (blind after a fill, tokens
// only, no values in the record) are in peti-kontrak.test.ts, which runs over this adapter as well as the fake.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, loadLaman, loadPeti } from '../src/config.js';
import { larianKering, tulisSlot } from '../src/laman/pandu.js';
import type { PanduLaman } from '../src/laman/pandu-jenis.js';
import { KAEDAH_HALAMAN_AV, PetiAgentVault, logMasukDariAv } from '../src/peti/agentvault.js';
import { RalatSdkTiada, petiDariEnv } from '../src/peti/av-kilang.js';
import { arahanHidupContoh } from '../src/peti/hidup-arahan.js';
import { hidupContoh, type AlatHidup } from '../src/peti/hidup-contoh.js';
import type { RekodSesi } from '../src/peti/jenis.js';
import { PetiPalsu } from '../src/peti/palsu.js';
import { buatPeti } from '../src/peti/sesi.js';
import { sdkTiruan } from './av-tiruan.js';

const laman = loadLaman('contoh');
const pandu = laman.pandu as PanduLaman;
const kelayakan = { emel: 'ejen@contoh.test', kata_laluan: 'sintetik-bukan-rahsia' };
const k = { apiKey: 'av_kunci_ujian', proxyUrl: 'wss://proxy.test/v1' };

function sedia(opsyen: { newPageGagal?: boolean; sesiMaks?: number } = {}) {
  const palsu = new PetiPalsu({ pandu, kelayakan, ...(opsyen.sesiMaks === undefined ? {} : { sesiMaks: opsyen.sesiMaks }) });
  const { sdk, jejak } = sdkTiruan(palsu, opsyen);
  const backend = new PetiAgentVault(sdk, k);
  return { palsu, jejak, backend, peti: buatPeti(backend, { tungguMs: loadPeti().tunggu_ms }) };
}

describe('sample site through the adapter', () => {
  it('signs in with tokens, writes the notice in both languages and saves; the public settings change', async () => {
    const { palsu, jejak, peti } = sedia();
    const hasil = await tulisSlot(peti, pandu, 'notice', { ms: 'Tutup hujung minggu ini', en: 'Closed this weekend' }, 140);
    expect(hasil.rekod.buta).toBe(true);
    expect(hasil.rekod.tangkapan.selepas?.hitam).toBe(true);
    expect(palsu.tetapanAwam().notice).toEqual({ ms: 'Tutup hujung minggu ini', en: 'Closed this weekend' });
    expect(new Set(jejak.ahli).size).toBeGreaterThan(0);
    for (const a of jejak.ahli) expect(KAEDAH_HALAMAN_AV).toContain(a);
    expect(palsu.sesiTerbuka).toBe(0);
  });

  it('dry run counts every selector once and saves nothing', async () => {
    const { palsu, peti } = sedia();
    const hasil = await larianKering(peti, pandu);
    expect(hasil.ok).toBe(true);
    expect(Object.values(hasil.kiraan).every((n) => n === 1)).toBe(true);
    expect(palsu.tetapanAwam()).toEqual({});
  });

  it('passes the key and proxy to the SDK only', async () => {
    const { jejak, peti } = sedia();
    await peti.tokenUntuk(pandu.asas);
    const sesi = await peti.buka();
    const rekod = await sesi.tutup();
    expect(jejak.kunciDilihat).toEqual([k.apiKey, k.apiKey]);
    expect(jejak.proxyDilihat).toEqual([k.proxyUrl]);
    expect(JSON.stringify(rekod)).not.toContain(k.apiKey);
    expect(jejak.pelayarDitutup).toBe(1);
  });
});

describe('adapter edges', () => {
  it('a vendor error code comes back as the named error', async () => {
    const { peti } = sedia({ sesiMaks: 0 });
    await expect(peti.buka()).rejects.toMatchObject({ kod: 'session_limit' });
  });

  it('closes the browser when the page cannot open', async () => {
    const { peti, jejak, palsu } = sedia({ newPageGagal: true });
    await expect(peti.buka()).rejects.toMatchObject({ kod: 'session_limit' });
    expect(jejak.pelayarDitutup).toBe(1);
    expect(palsu.sesiTerbuka).toBe(0);
  });

  it('catalogue: a login with no website matches nothing, the username stands in for a missing email token', () => {
    expect(logMasukDariAv({ label: 'x', tokens: { password: 'av_login_x_password_a' } })).toBeNull();
    expect(logMasukDariAv({ label: 'x', website: 'a.test', tokens: { username: 'av_u', password: 'av_p' } })?.token).toEqual({ emel: 'av_u', kata_laluan: 'av_p' });
    expect(logMasukDariAv({ label: 'x', website: 'a.test', tokens: { password: 'av_p' } })?.token).toEqual({ kata_laluan: 'av_p' });
  });

  it('catalogue keeps exact hosts only (a parent-domain login would fail the per-host token lock)', async () => {
    const sdk = sdkTiruan(new PetiPalsu({ pandu, kelayakan })).sdk;
    const lain = { ...sdk, tokensForUrl: async () => ({ logins: [{ label: 'induk', website: 'sasateguh.com', tokens: { password: 'av_p' } }] }) };
    expect(await new PetiAgentVault(lain, k).katalog(pandu.asas)).toEqual([]);
  });

  it('the adapter source calls no script runner, field read, snapshot or clipboard', () => {
    const teks = readFileSync(path.join(REPO_ROOT, 'src/peti/agentvault.ts'), 'utf8');
    const panggilan = ['evaluate', 'inputValue', 'textContent', 'innerText', 'innerHTML', 'snapshot', 'content', 'networkLog', 'getAttribute'].map((n) => `.${n}(`);
    for (const dilarang of [...panggilan, 'clipboard']) {
      expect(teks).not.toContain(dilarang);
    }
  });
});

describe('factory', () => {
  const sdk = sdkTiruan(new PetiPalsu({ pandu, kelayakan })).sdk;

  it('no key = no vault, and the SDK is not even imported', async () => {
    let dimuat = 0;
    expect(await petiDariEnv({}, async () => ((dimuat += 1), sdk))).toBeNull();
    expect(dimuat).toBe(0);
  });

  it('a key with the SDK missing or misshapen is an error, never a quiet fall back to the fake', async () => {
    await expect(petiDariEnv({ SELF_AGENT_PAY_API_KEY: 'k' }, () => Promise.reject(new Error('ERR_MODULE_NOT_FOUND')))).rejects.toBeInstanceOf(RalatSdkTiada);
    await expect(petiDariEnv({ SELF_AGENT_PAY_API_KEY: 'k' }, async () => ({ chromium: {} }))).rejects.toBeInstanceOf(RalatSdkTiada);
  });

  it('a key builds the real adapter from the configured package, proxy from env or config', async () => {
    const dimuat: string[] = [];
    const muat = async (n: string) => (dimuat.push(n), sdk);
    expect(await petiDariEnv({ SELF_AGENT_PAY_API_KEY: 'k' }, muat)).toBeInstanceOf(PetiAgentVault);
    expect(dimuat).toEqual([loadPeti().sdk_modul]);
    expect(loadPeti().proxy_url).toMatch(/^wss:\/\//);
  });
});

describe('live sample-site check (npm run hidup:contoh) over the adapter', () => {
  function alat(o: { sesiMaks?: number; awamSalah?: boolean } = {}) {
    const s = sedia(o.sesiMaks === undefined ? {} : { sesiMaks: o.sesiMaks });
    const bukti: Array<[string, RekodSesi]> = [];
    const log: string[] = [];
    const a: AlatHidup = {
      peti: s.peti,
      pandu,
      panjangMaks: 140,
      templat: loadPeti().hidup_contoh,
      ambilAwam: async () => (o.awamSalah === true ? { notice: { ms: 'lama', en: 'old' } } : { notice: s.palsu.tetapanAwam().notice }),
      tulisBukti: (n, r) => bukti.push([n, r]),
      log: (b) => log.push(b),
      kini: () => new Date('2026-12-05T01:00:00Z'),
    };
    return { ...s, a, bukti, log };
  }

  it('PASS: dry run, one write in each language, public API shows it; evidence holds no value', async () => {
    const { a, bukti, log, palsu } = alat();
    expect(await hidupContoh(a)).toBe(0);
    expect(log.at(-1)).toMatch(/^PASS/);
    expect(bukti.map(([n]) => n)).toEqual(['kering', 'tulis']);
    const teks = JSON.stringify(bukti);
    for (const v of [...Object.values(palsu.tetapanAwam().notice ?? {}), kelayakan.kata_laluan, kelayakan.emel, 'avtok_']) expect(teks).not.toContain(v);
    expect(bukti[1]?.[1]).toMatchObject({ buta: true, isian: { token_log_masuk: 2 } });
  });

  it('FAIL when the public API does not show the notice', async () => {
    const { a, log } = alat({ awamSalah: true });
    expect(await hidupContoh(a)).toBe(1);
    expect(log.at(-1)).toMatch(/^FAIL public API/);
  });

  it('FAIL with the vendor code when the vault is busy', async () => {
    const { a, log } = alat({ sesiMaks: 0 });
    expect(await hidupContoh(a)).toBe(1);
    expect(log.at(-1)).toBe('FAIL session_limit (cuba_kemudian)');
  });

  it('refuses to start without an Agent Vault key', async () => {
    expect(await arahanHidupContoh({})).toBe(3);
  });
});
