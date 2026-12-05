// A stand-in for the Agent Vault SDK with the shapes recorded in src/peti/agentvault.ts, driving the fake vault and
// sample site underneath. The contract suite runs over it so the real adapter is held to the same promises as the fake.
// Its page throws on any member the adapter is not allowed to touch (a script runner, a field read, a snapshot).
import { KAEDAH_HALAMAN_AV, type HalamanAv, type PelayarAv, type SdkAv } from '../src/peti/agentvault.js';
import type { PetiPalsu } from '../src/peti/palsu.js';

export interface JejakTiruan {
  /** Every page member the adapter reached for, in order. */
  ahli: string[];
  kunciDilihat: string[];
  proxyDilihat: string[];
  pelayarDitutup: number;
}

function halamanTerkawal(sasaran: HalamanAv, jejak: JejakTiruan): HalamanAv {
  const dibenar = new Set<string>(KAEDAH_HALAMAN_AV);
  return new Proxy(sasaran, {
    get(t, ahli, penerima) {
      if (typeof ahli === 'string') {
        // `then` is how `await` probes any object; it is not a page call.
        if (ahli === 'then') return undefined;
        jejak.ahli.push(ahli);
        if (!dibenar.has(ahli)) throw new Error(`page member not allowed for the adapter: ${ahli}`);
      }
      return Reflect.get(t, ahli, penerima) as unknown;
    },
  });
}

export function sdkTiruan(palsu: PetiPalsu, opsyen: { newPageGagal?: boolean } = {}): { sdk: SdkAv; jejak: JejakTiruan } {
  const jejak: JejakTiruan = { ahli: [], kunciDilihat: [], proxyDilihat: [], pelayarDitutup: 0 };
  const sdk: SdkAv = {
    async tokensForUrl(url, { apiKey }) {
      jejak.kunciDilihat.push(apiKey);
      const logins = (await palsu.katalog(url)).map((lm) => ({
        label: lm.label,
        website: lm.hos,
        tokens: lm.token.emel === undefined ? { password: lm.token.kata_laluan } : { email: lm.token.emel, password: lm.token.kata_laluan },
      }));
      return { logins };
    },
    chromium: {
      async launch({ apiKey, proxyUrl }): Promise<PelayarAv> {
        jejak.kunciDilihat.push(apiKey);
        jejak.proxyDilihat.push(proxyUrl);
        const bawah = await palsu.bukaPelayar();
        return {
          async newPage() {
            if (opsyen.newPageGagal === true) throw Object.assign(new Error('session_limit'), { code: 'session_limit' });
            const halaman: HalamanAv = {
              goto: (url) => bawah.pergi(url),
              // The proxy resolves a vault token at fill time; anything else is typed as given.
              fill: (pemilih, nilai) => (nilai.startsWith('avtok_') ? bawah.isiToken(pemilih, nilai) : bawah.isi(pemilih, nilai)),
              click: (pemilih) => bawah.klik(pemilih),
              press: (_pemilih, kekunci) => bawah.tekan(kekunci),
              waitForSelector: (pemilih, o) => bawah.tunggu(pemilih, o?.timeout ?? 0),
              locator: (pemilih) => ({ count: () => bawah.kira(pemilih) }),
              async observe() {
                const p = await bawah.perhati();
                return { passwordField: p.nampakLogMasuk, identifierField: p.nampakLogMasuk, error: p.ralat, rateLimited: false, signInPrompt: !p.sudahMasuk, accountControl: p.sudahMasuk };
              },
              detectChallenge: async () => ({ detected: (await bawah.perhati()).cabaran }),
              screenshot: () => bawah.tangkap(),
              close: () => bawah.tutup(),
            };
            return halamanTerkawal(halaman, jejak);
          },
          async close() {
            jejak.pelayarDitutup += 1;
            await bawah.tutup();
          },
        };
      },
    },
  };
  return { sdk, jejak };
}
