// Blind-driver contract (PRD §5.3, K5, H5). If any of these goes red, the agent could read what it must not.
import { describe, expect, it } from 'vitest';
import { loadLaman, loadPeti } from '../src/config.js';
import { sebabPemilihDitolak, medanKelayakan } from '../src/peti/aturan.js';
import { PetiAgentVault } from '../src/peti/agentvault.js';
import type { PetiBackend } from '../src/peti/jenis.js';
import { PetiPalsu } from '../src/peti/palsu.js';
import { KAEDAH_SESI, buatPeti } from '../src/peti/sesi.js';
import { RalatPeti } from '../src/peti/ralat.js';
import type { PanduLaman } from '../src/laman/pandu-jenis.js';
import { sdkTiruan } from './av-tiruan.js';

function ada<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('expected a value');
  return v;
}

const pandu = loadLaman('contoh').pandu as PanduLaman;
const kelayakan = { emel: 'ejen@contoh.test', kata_laluan: 'sintetik-bukan-rahsia' };

describe.each(['palsu', 'agentvault'] as const)('contract over the %s backend', (jenis) => {
  function sedia(opsyen: Partial<ConstructorParameters<typeof PetiPalsu>[0]> = {}) {
    const palsu = new PetiPalsu({ pandu, kelayakan, ...opsyen });
    // Same suite, two backends: the fake directly, and the real adapter over an SDK stand-in driving the same fake.
    const backend: PetiBackend = jenis === 'palsu' ? palsu : new PetiAgentVault(sdkTiruan(palsu).sdk, { apiKey: 'av_kunci_ujian', proxyUrl: 'wss://proxy.test/v1' });
    return { palsu, backend, peti: buatPeti(backend, { tungguMs: loadPeti().tunggu_ms }) };
  }

  async function masuk() {
    const s = sedia();
    const login = await s.peti.tokenUntuk(pandu.asas + pandu.log_masuk.laluan);
    const sesi = await s.peti.buka();
    await sesi.pergi(pandu.asas + pandu.log_masuk.laluan);
    await sesi.isiToken(pandu.log_masuk.emel, ada(ada(login[0]).token.emel));
    await sesi.isiToken(pandu.log_masuk.kunci, ada(login[0]).token.kata_laluan);
    await sesi.klik(pandu.log_masuk.hantar);
    return { ...s, sesi, login };
  }

  describe('session surface', () => {
    it('offers only the allowed methods: no script runner, field read or clipboard', async () => {
      const { peti } = sedia();
      const sesi = await peti.buka();
      const kaedah = Object.keys(sesi).filter((k) => typeof (sesi as unknown as Record<string, unknown>)[k] === 'function');
      expect(kaedah.sort()).toEqual([...KAEDAH_SESI].sort());
      for (const dilarang of ['evaluate', 'nilai', 'baca', 'inputValue', 'textContent', 'innerText', 'clipboard', 'papanKlip', 'snapshot', 'content']) {
        expect(dilarang in sesi).toBe(false);
      }
      expect(Object.isFrozen(sesi)).toBe(true);
    });

    it('the backend browser exposes no read method either', async () => {
      const { backend } = sedia();
      const pelayar = await backend.bukaPelayar();
      const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(pelayar)).filter((k) => k !== 'constructor');
      const awam = proto.filter((k) => !['p', 'catat', 'semakButa', 'ada'].includes(k));
      expect(awam.sort()).toEqual([...KAEDAH_SESI].sort());
    });
  });

  describe('blind after the first token fill', () => {
    it('is not blind before, and blind after, a token fill', async () => {
      const { sesi } = await masuk();
      expect(sesi.buta).toBe(true);
      expect(sesi.rekod.isian).toEqual({ token_log_masuk: 2, teks_biasa: 0 });
    });

    it('refuses digit and value selectors before they reach the proxy', async () => {
      const { sesi, palsu } = await masuk();
      const sebelum = palsu.panggilan.length;
      for (const s of ['text=RM 25', ':has-text("2 Dis")', 'input[value="x"]', 'td:text-matches("\\\\d+")', '//td[contains(text(),"9")]']) {
        await expect(sesi.kira(s)).rejects.toMatchObject({ kod: 'sensitive_data_blocked' });
        await expect(sesi.tunggu(s, 10)).rejects.toMatchObject({ kod: 'sensitive_data_blocked' });
        await expect(sesi.klik(s)).rejects.toMatchObject({ kod: 'sensitive_data_blocked' });
      }
      expect(palsu.panggilan.length).toBe(sebelum);
      expect(sesi.rekod.kod_ralat).toBe('sensitive_data_blocked');
    });

    it('still allows plain selectors and text matches without digits', async () => {
      const { sesi } = await masuk();
      await expect(sesi.kira(pandu.tanda_masuk)).resolves.toBe(1);
      expect(sebabPemilihDitolak('button:has-text("Waktu buka")')).toBeNull();
      expect(sebabPemilihDitolak('#field-notice-ms')).toBeNull();
    });

    it('the after-fill capture is black and the before-fill capture is not', async () => {
      const { peti } = sedia();
      const login = await peti.tokenUntuk(pandu.asas + pandu.log_masuk.laluan);
      const sesi = await peti.buka();
      await sesi.pergi(pandu.asas + pandu.log_masuk.laluan);
      expect((await sesi.tangkap()).hitam).toBe(false);
      await sesi.isiToken(pandu.log_masuk.emel, ada(ada(login[0]).token.emel));
      expect((await sesi.tangkap()).hitam).toBe(true);
      const rekod = await sesi.tutup();
      expect(rekod.tangkapan.sebelum?.hitam).toBe(false);
      expect(rekod.tangkapan.selepas?.hitam).toBe(true);
      expect(rekod.tangkapan.selepas?.sha256).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe('credential fields take vault tokens only', () => {
    it('refuses plain text into a password field', async () => {
      const { peti, palsu } = sedia();
      const sesi = await peti.buka();
      await sesi.pergi(pandu.asas + pandu.log_masuk.laluan);
      await expect(sesi.isi(pandu.log_masuk.kunci, 'hunter2')).rejects.toMatchObject({ kod: 'fill_rejected' });
      expect(palsu.panggilan.some((c) => c.startsWith('isi '))).toBe(false);
      expect(medanKelayakan('input[type=password]')).toBe(true);
      expect(medanKelayakan('#field-notice-ms')).toBe(false);
    });

    it('refuses a value that is not a token from the catalogue', async () => {
      const { peti } = sedia();
      await peti.tokenUntuk(pandu.asas);
      const sesi = await peti.buka();
      await sesi.pergi(pandu.asas + pandu.log_masuk.laluan);
      await expect(sesi.isiToken(pandu.log_masuk.kunci, 'sintetik-bukan-rahsia')).rejects.toMatchObject({ kod: 'fill_rejected' });
      expect(sesi.buta).toBe(false);
    });

    it('refuses a token on another website', async () => {
      const { peti } = sedia();
      const login = await peti.tokenUntuk(pandu.asas);
      const sesi = await peti.buka();
      await expect(sesi.pergi('http://selaras.sasateguh.com/')).rejects.toMatchObject({ kod: 'insecure_page' });
      await sesi.pergi('https://contoh-lain.test/login');
      await expect(sesi.isiToken('input[name=password]', ada(login[0]).token.kata_laluan)).rejects.toMatchObject({ kod: 'scope_denied' });
    });

    it('refuses a token typed as plain text', async () => {
      const { peti } = sedia();
      const login = await peti.tokenUntuk(pandu.asas);
      const sesi = await peti.buka();
      await sesi.pergi(pandu.asas + pandu.log_masuk.laluan);
      await expect(sesi.isi('#search', ada(login[0]).token.kata_laluan)).rejects.toBeInstanceOf(RalatPeti);
    });
  });

  describe('session record holds no values', () => {
    it('never contains a token, the synthetic password or a notice text', async () => {
      const { sesi, login } = await masuk();
      await sesi.pergi(pandu.asas + '/admin');
      await sesi.klik(pandu.tab as string);
      await sesi.isi('#field-notice-ms', 'Tutup 25 Dis kerana cuti');
      const teks = JSON.stringify(await sesi.tutup());
      for (const rahsia of [ada(login[0]).token.kata_laluan, ada(ada(login[0]).token.emel), kelayakan.kata_laluan, kelayakan.emel, 'Tutup 25 Dis']) {
        expect(teks).not.toContain(rahsia);
      }
      expect(JSON.parse(teks)).toMatchObject({ hos: ['selaras.sasateguh.com'], buta: true, isian: { token_log_masuk: 2, teks_biasa: 1 } });
    });
  });
});
