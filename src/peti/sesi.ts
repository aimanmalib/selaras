// The vault driver (PRD §5.3): a thin layer over whichever backend runs the browser.
// After the first token fill the session is blind. It cannot run page scripts, read field values or use the clipboard,
// and it refuses digit or value selectors before they reach the proxy. Every session leaves an evidence record with no values.
import { createHash } from 'node:crypto';
import { medanKelayakan, sebabPemilihDitolak, urlSelamat } from './aturan.js';
import type { LogMasuk, Pelayar, Pemerhatian, PetiBackend, RekodSesi, RingkasanTangkapan, Tangkapan } from './jenis.js';
import { pngHitam } from './png.js';
import { RalatPeti, daripadaSdk } from './ralat.js';

export interface Sesi {
  pergi(url: string): Promise<void>;
  klik(pemilih: string): Promise<void>;
  tekan(kekunci: string): Promise<void>;
  isi(pemilih: string, teks: string): Promise<void>;
  isiToken(pemilih: string, token: string): Promise<void>;
  kira(pemilih: string): Promise<number>;
  tunggu(pemilih: string, masaMs?: number): Promise<void>;
  perhati(): Promise<Pemerhatian>;
  tangkap(): Promise<Tangkapan>;
  tutup(): Promise<RekodSesi>;
  readonly buta: boolean;
  readonly rekod: RekodSesi;
}

export interface Peti {
  tokenUntuk(url: string): Promise<LogMasuk[]>;
  buka(): Promise<Sesi>;
}

/** The only methods a session has. The contract test fails if anything else (a field read, a script runner) appears. */
export const KAEDAH_SESI = ['pergi', 'klik', 'tekan', 'isi', 'isiToken', 'kira', 'tunggu', 'perhati', 'tangkap', 'tutup'] as const;

export interface PilihanPeti {
  tungguMs: number;
  jam?: () => Date;
}

function ringkas(png: Uint8Array, hitam: boolean): RingkasanTangkapan {
  return { sha256: createHash('sha256').update(png).digest('hex'), bait: png.byteLength, hitam };
}

export function buatPeti(backend: PetiBackend, pilihan: PilihanPeti): Peti {
  const jam = pilihan.jam ?? (() => new Date());
  const dikeluarkan = new Map<string, string>();

  async function tokenUntuk(url: string): Promise<LogMasuk[]> {
    const u = urlSelamat(url);
    if (u === null) throw new RalatPeti('insecure_page');
    const senarai = await panggil(() => backend.katalog(u.href));
    for (const lm of senarai) {
      for (const tok of [lm.token.emel, lm.token.kata_laluan]) if (tok !== undefined) dikeluarkan.set(tok, lm.hos);
    }
    return senarai;
  }

  async function buka(): Promise<Sesi> {
    const pelayar: Pelayar = await panggil(() => backend.bukaPelayar());
    return bungkus(pelayar);
  }

  function bungkus(pelayar: Pelayar): Sesi {
    const rekod: RekodSesi = {
      mula: jam().toISOString(),
      tamat: null,
      hos: [],
      isian: { token_log_masuk: 0, teks_biasa: 0 },
      buta: false,
      kod_ralat: null,
      tangkapan: { sebelum: null, selepas: null },
    };
    let hosKini: string | null = null;
    let ditutup = false;

    async function jaga<T>(f: () => Promise<T>): Promise<T> {
      if (ditutup) throw new RalatPeti('hard_timeout', 'session already closed');
      try {
        return await panggil(f);
      } catch (err) {
        if (err instanceof RalatPeti && rekod.kod_ralat === null) rekod.kod_ralat = err.kod;
        throw err;
      }
    }

    function semakPemilih(pemilih: string): void {
      if (!rekod.buta) return;
      const sebab = sebabPemilihDitolak(pemilih);
      if (sebab !== null) throw new RalatPeti('sensitive_data_blocked', sebab);
    }

    const sesi: Sesi = {
      get buta() {
        return rekod.buta;
      },
      get rekod() {
        return structuredClone(rekod);
      },
      pergi: (url) =>
        jaga(async () => {
          const u = urlSelamat(url);
          if (u === null) throw new RalatPeti('insecure_page');
          await pelayar.pergi(u.href);
          hosKini = u.host;
          if (!rekod.hos.includes(u.host)) rekod.hos.push(u.host);
        }),
      klik: (pemilih) =>
        jaga(async () => {
          semakPemilih(pemilih);
          await pelayar.klik(pemilih);
        }),
      tekan: (kekunci) => jaga(() => pelayar.tekan(kekunci)),
      isi: (pemilih, teks) =>
        jaga(async () => {
          if (medanKelayakan(pemilih)) throw new RalatPeti('fill_rejected', 'credential fields take vault tokens only');
          if (dikeluarkan.has(teks)) throw new RalatPeti('fill_rejected', 'tokens go through isiToken');
          semakPemilih(pemilih);
          await pelayar.isi(pemilih, teks);
          rekod.isian.teks_biasa += 1;
        }),
      isiToken: (pemilih, token) =>
        jaga(async () => {
          const hos = dikeluarkan.get(token);
          if (hos === undefined) throw new RalatPeti('fill_rejected', 'value is not a token from the vault catalogue');
          if (hosKini !== hos) throw new RalatPeti('scope_denied', 'token belongs to another site');
          semakPemilih(pemilih);
          await pelayar.isiToken(pemilih, token);
          rekod.isian.token_log_masuk += 1;
          rekod.buta = true;
        }),
      kira: (pemilih) =>
        jaga(async () => {
          semakPemilih(pemilih);
          return pelayar.kira(pemilih);
        }),
      tunggu: (pemilih, masaMs = pilihan.tungguMs) =>
        jaga(async () => {
          semakPemilih(pemilih);
          await pelayar.tunggu(pemilih, masaMs);
        }),
      perhati: () => jaga(() => pelayar.perhati()),
      tangkap: () =>
        jaga(async () => {
          const png = await pelayar.tangkap();
          const hitam = pngHitam(png);
          // The image is for the evidence file only. No caller decides anything from a capture taken after a token fill.
          rekod.tangkapan[rekod.buta ? 'selepas' : 'sebelum'] = ringkas(png, hitam);
          return { png, hitam };
        }),
      tutup: async () => {
        if (!ditutup) {
          ditutup = true;
          rekod.tamat = jam().toISOString();
          await pelayar.tutup().catch(() => undefined);
        }
        return structuredClone(rekod);
      },
    };
    return Object.freeze(sesi);
  }

  return Object.freeze({ tokenUntuk, buka });
}

async function panggil<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (err) {
    throw daripadaSdk(err);
  }
}
