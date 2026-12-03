// Site adapter on top of the vault driver (PRD §5.4, K14). One login attempt per run; the session is closed on every path.
import type { Peti, Sesi } from '../peti/sesi.js';
import type { RekodSesi } from '../peti/jenis.js';
import { RalatPeti } from '../peti/ralat.js';
import type { PanduLaman } from './pandu-jenis.js';

export type KodRalatLaman = 'tiada_log_masuk' | 'tiada_token_emel' | 'log_masuk_gagal' | 'teks_terlalu_panjang' | 'slot_tidak_dikenali';

export class RalatLaman extends Error {
  override name = 'RalatLaman';
  constructor(readonly kod: KodRalatLaman) {
    super(kod);
  }
}

export interface HasilPandu {
  ok: boolean;
  kod_ralat: string | null;
  rekod: RekodSesi;
}

export interface HasilKering extends HasilPandu {
  /** Selector → number of matches. A dry run passes only when every count is exactly 1. */
  kiraan: Record<string, number>;
}

function url(p: PanduLaman, laluan: string): string {
  return p.asas.replace(/\/$/, '') + laluan;
}

/** Group a slot's languages by admin page, keeping the order in config (BM before EN where locales fall back). */
function ikutHalaman(p: PanduLaman, slot: string, bahasa: string[]): Map<string, { kod: string; pemilih: string }[]> {
  const medan = p.medan[slot];
  if (medan === undefined) throw new RalatLaman('slot_tidak_dikenali');
  const out = new Map<string, { kod: string; pemilih: string }[]>();
  for (const [kod, m] of Object.entries(medan)) {
    if (!bahasa.includes(kod)) continue;
    const list = out.get(m.laluan) ?? [];
    list.push({ kod, pemilih: m.pemilih });
    out.set(m.laluan, list);
  }
  return out;
}

/** Sign in with vault tokens. Exactly one attempt: a failure stops the run (no second try against a client CMS). */
export async function logMasuk(peti: Peti, sesi: Sesi, p: PanduLaman): Promise<void> {
  const halaman = url(p, p.log_masuk.laluan);
  const host = new URL(halaman).host;
  const login = (await peti.tokenUntuk(halaman)).find((l) => l.hos === host);
  if (login === undefined) throw new RalatLaman('tiada_log_masuk');
  if (login.token.emel === undefined) throw new RalatLaman('tiada_token_emel');
  await sesi.pergi(halaman);
  if ((await sesi.perhati()).cabaran) throw new RalatPeti('challenge_required', 'stopped and reported; no bypass');
  await sesi.tangkap();
  await sesi.isiToken(p.log_masuk.emel, login.token.emel);
  await sesi.isiToken(p.log_masuk.kunci, login.token.kata_laluan);
  await sesi.klik(p.log_masuk.hantar);
  try {
    await sesi.tunggu(p.tanda_masuk);
  } catch (err) {
    if (!(err instanceof RalatPeti) || err.tindakan !== 'cuba_kemudian') throw err;
  }
  const lihat = await sesi.perhati();
  await sesi.tangkap();
  if (lihat.cabaran) throw new RalatPeti('challenge_required', 'stopped and reported; no bypass');
  if (!lihat.sudahMasuk) throw new RalatLaman('log_masuk_gagal');
}

async function dalamSesi<T extends object>(peti: Peti, kerja: (sesi: Sesi) => Promise<T>, kosong: T): Promise<T & HasilPandu> {
  const sesi = await peti.buka();
  let hasil: T = kosong;
  let kod: string | null = null;
  try {
    hasil = await kerja(sesi);
  } catch (err) {
    if (err instanceof RalatPeti || err instanceof RalatLaman) kod = err.kod;
    else {
      await sesi.tutup();
      throw err;
    }
  }
  const rekod = await sesi.tutup();
  if (kod !== null && rekod.kod_ralat === null) rekod.kod_ralat = kod;
  return { ...hasil, ok: kod === null, kod_ralat: kod, rekod };
}

/** K14 dry run: sign in, open each settings page and tab, count every selector. Fills nothing and saves nothing. */
export async function larianKering(peti: Peti, p: PanduLaman): Promise<HasilKering> {
  const kiraan: Record<string, number> = {};
  const hasil = await dalamSesi(
    peti,
    async (sesi) => {
      await logMasuk(peti, sesi, p);
      const halaman = new Map<string, string[]>();
      for (const medan of Object.values(p.medan)) {
        for (const m of Object.values(medan)) halaman.set(m.laluan, [...(halaman.get(m.laluan) ?? []), m.pemilih]);
      }
      for (const [laluan, pemilih] of halaman) {
        await sesi.pergi(url(p, laluan));
        if (p.tab !== null) {
          kiraan[p.tab] = await sesi.kira(p.tab);
          if (kiraan[p.tab] === 1) await sesi.klik(p.tab);
        }
        for (const s of [...pemilih, p.simpan]) kiraan[s] = await sesi.kira(s);
      }
      return { kiraan };
    },
    { kiraan },
  );
  return { ...hasil, kiraan, ok: hasil.ok && Object.keys(kiraan).length > 0 && Object.values(kiraan).every((n) => n === 1) };
}

/** Write one slot (all given languages), save each page, and wait for the success marker. An empty string clears it. */
export async function tulisSlot(peti: Peti, p: PanduLaman, slot: string, nilai: Record<string, string>, panjangMaks: number): Promise<HasilPandu> {
  if (Object.values(nilai).some((v) => [...v].length > panjangMaks)) throw new RalatLaman('teks_terlalu_panjang');
  const kumpulan = ikutHalaman(p, slot, Object.keys(nilai));
  return dalamSesi(
    peti,
    async (sesi) => {
      await logMasuk(peti, sesi, p);
      for (const [laluan, medan] of kumpulan) {
        await sesi.pergi(url(p, laluan));
        if (p.tab !== null) await sesi.klik(p.tab);
        for (const m of medan) await sesi.isi(m.pemilih, nilai[m.kod] ?? '');
        await sesi.klik(p.simpan);
        await sesi.tunggu(p.tanda_berjaya);
      }
      return {};
    },
    {},
  );
}
