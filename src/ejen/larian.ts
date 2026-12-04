// One run (PRD 5.1, steps 0–10), with every outside effect passed in so tests drive it over the fake vault.
// Steps: stop switch → paid read → new posts → candidates → compare with the public API → approval → write through
// the vault → check from outside → roll back once on a failed check → receipt (real sites only) → owner notice.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import type { Laman } from '../config.js';
import { t, type Lang, type Messages } from '../i18n.js';
import type { Keluaran } from '../bayar/bayar.js';
import { baris as buatBaris, type Baris, type JenisBaris } from '../lejar/lejar.js';
import { bacaPos, dalamTempoh, type Pos } from '../sumber/instagram.js';
import { Dihentikan, KOD_HENTI, damaiTertunggak, laksanaSekali, type StatusNiat, type StorNiat } from '../dasar/pintu.js';
import { RalatEkstrak } from '../ekstrak/model.js';
import { hariIni, masalahCalon, tarikhPanjang, teksNotis, type Calon } from '../ekstrak/sahkan.js';
import type { HasilPandu } from '../laman/pandu.js';
import type { Saluran } from './saluran-config.js';
import { ciptaKelulusan, lulusBelumDilaksana, tandaDilaksana, type Kerja, type StorKelulusan } from './kelulusan.js';
import { notisInfo, notisTindakan, type Notis } from './notis.js';
import type { ArahanNota } from './nota.js';

export type Teks = Record<Lang, string>;

export interface Bergantung {
  laman: Laman;
  saluran: Saluran;
  zonWaktu: string;
  tempohPosHari: number;
  /** Instagram account named in the sample-site notice (R6). */
  akaun: string;
  mesej: Record<Lang, Messages>;
  laluanHenti: string;
  lejar: () => Baris[];
  tulisLejar: (b: Baris) => void;
  notis: (n: Notis) => void;
  /** Paid read of the posts source (PRD 5.1 steps 1–2); writes its own ledger line. */
  baca: (larianHari: number) => Promise<Keluaran>;
  /** The deterministic idempotency key that read will pay with (src/bayar/kunci.ts); it is also the intent key. */
  kunciBayar: (larianHari: number) => string;
  /** Model extraction; absent on the sample site (K33: no model call there). */
  ekstrak?: (kapsyen: string, hari: string) => Promise<Calon[]>;
  bacaAwam: () => Promise<Teks>;
  tulis: (nilai: Teks) => Promise<HasilPandu>;
  resit?: (rekod: { id: string; laman: string; slot: string; sah: boolean; kunci_niat: string }) => Promise<{ hash: string; cincang: string }>;
  arahan: ArahanNota[];
  notaDiproses: (id: string) => void;
  storKelulusan: StorKelulusan;
  storNiat: StorNiat;
  kini: () => Date;
}

export interface HasilLarian {
  rc: number;
  jenis: JenisBaris[];
}

const SLOT = 'notice';
const sama = (a: Teks, b: Teks): boolean => a.ms.trim() === b.ms.trim() && a.en.trim() === b.en.trim();
const cincangTeks = (teks: Teks): string => createHash('sha256').update(`${teks.ms.trim()}\n${teks.en.trim()}`).digest('hex');
/** Deterministic per job and value: the same job never writes twice; a later job may write an earlier value again. */
const kunciUbah = (laman: string, idKerja: string, teks: Teks): string => `ubah-${laman}-${SLOT}-${cincangTeks(teks).slice(0, 16)}-${idKerja.slice(0, 8)}`;

class Konteks {
  readonly jenis: JenisBaris[] = [];
  constructor(readonly d: Bergantung, readonly larian: string) {}

  tulis(jenis: JenisBaris, medan: Record<string, unknown> = {}): Baris {
    const b = buatBaris(jenis, this.larian, this.d.laman.id, medan, this.d.kini());
    this.d.tulisLejar(b);
    this.jenis.push(jenis);
    return b;
  }

  pemilik(kunci: string, nilai: Record<string, string>, tindakan: boolean): void {
    const mesej = t(this.d.mesej.ms, kunci, { laman: this.d.laman.nama, ...nilai });
    this.d.notis(tindakan ? notisTindakan(this.d.laman.id, mesej, this.d.kini()) : notisInfo(this.d.laman.id, mesej, this.d.kini()));
  }
}

function sudahDibayar(d: Bergantung, kunci: string): boolean {
  return d.lejar().some((b) => b.jenis === 'bayar' && b.kunci_idempoten === kunci);
}

function larianHariIni(d: Bergantung): number {
  const hari = d.kini().toISOString().slice(0, 10);
  return new Set(d.lejar().filter((b) => b.laman === d.laman.id && b.masa.startsWith(hari) && b.jenis === 'larian').map((b) => b.larian)).size;
}

interface HasilTulis {
  /** null = the save itself failed or timed out: the outcome is unknown until the next run reconciles it. */
  status: StatusNiat | null;
  rekod: unknown;
  kod: string | null;
}

/** Every site write goes through here: the stop switch right before the save and an intent on disk (K24). */
async function tulisPintu(d: Bergantung, teks: Teks, kunci: string): Promise<HasilTulis> {
  let rekod: unknown = null;
  let kod: string | null = null;
  const status = await laksanaSekali(d.storNiat, {
    pintu: 'selaras-ubah-laman',
    kunci,
    laluanHenti: d.laluanHenti,
    jangka: cincangTeks(teks),
    kini: d.kini,
    hantar: async () => {
      const h = await d.tulis(teks);
      rekod = h.rekod;
      if (!h.ok) {
        kod = h.kod_ralat ?? 'tulis_gagal';
        throw new Error(kod);
      }
    },
    sudahKeluar: async () => sama(await d.bacaAwam(), teks),
  }).catch((err: unknown) => {
    if (err instanceof Dihentikan) throw err;
    return null;
  });
  return { status, rekod, kod };
}

/** K15: one attempt to put the old value back through the same door; the owner is told what really happened. */
async function pulihkan(k: Konteks, kerja: Kerja, lama: Teks, dibaca: Teks): Promise<void> {
  const { d } = k;
  const kunci = kunciUbah(d.laman.id, `g${kerja.id}`, lama);
  let g: HasilTulis;
  try {
    g = await tulisPintu(d, lama, kunci);
  } catch (err) {
    if (err instanceof Dihentikan) {
      k.tulis('ralat', { kerja: kerja.id, kod: 'undur-ditahan' });
      k.pemilik('owner.rollback_failed', { sebab: 'henti' }, true);
    }
    throw err;
  }
  if (g.status !== 'selesai') {
    k.tulis('ralat', { kerja: kerja.id, kod: 'undur-gagal', sebab: g.kod ?? g.status ?? 'tulis_gagal', rekod_sesi: g.rekod });
    k.pemilik('owner.rollback_failed', { sebab: g.kod ?? g.status ?? 'tulis_gagal' }, true);
    return;
  }
  k.tulis('ubah', { kerja: kerja.id, slot: SLOT, nilai_lama: dibaca, nilai_baharu: lama, kunci_niat: kunci, rekod_sesi: g.rekod, undur: true, sebab: 'gagal-sah' });
  if (!sama(await d.bacaAwam(), lama)) {
    k.tulis('ralat', { kerja: kerja.id, kod: 'undur-gagal-sah' });
    k.pemilik('owner.rollback_failed', { sebab: 'gagal-sah' }, true);
    return;
  }
  k.pemilik('owner.verify_failed', {}, true);
}

/** Steps 7–9 for one job: write through the vault (behind the stop switch and an intent), check, roll back once, receipt. */
async function laksana(k: Konteks, kerja: Kerja, undur = false): Promise<boolean> {
  const { d } = k;
  const lama = await d.bacaAwam();
  const kunci = kunciUbah(d.laman.id, undur ? `u${kerja.id}` : kerja.id, kerja.teks);
  const w = await tulisPintu(d, kerja.teks, kunci);
  if (w.status !== 'selesai') {
    const sebab = w.kod ?? w.status ?? 'tulis_gagal';
    k.tulis('ralat', { kerja: kerja.id, kod: sebab, rekod_sesi: w.rekod });
    // The save may or may not have reached the site: never say "nothing was changed" here.
    k.pemilik('owner.unknown', { sebab }, true);
    return false;
  }
  k.tulis('ubah', { kerja: kerja.id, slot: SLOT, nilai_lama: lama, nilai_baharu: kerja.teks, kunci_niat: kunci, rekod_sesi: w.rekod, undur });
  const selepas = await d.bacaAwam();
  if (!sama(selepas, kerja.teks)) {
    k.tulis('ralat', { kerja: kerja.id, kod: 'gagal-sah', dijangka: kerja.teks, dibaca: selepas });
    if (undur) k.pemilik('owner.rollback_failed', { sebab: 'gagal-sah' }, true);
    else await pulihkan(k, kerja, lama, selepas);
    return false;
  }
  k.tulis('sah', { kerja: kerja.id, slot: SLOT, nilai: selepas });
  if (d.laman.jenis !== 'contoh' && d.resit && !undur) {
    const r = await d.resit({ id: kerja.id, laman: d.laman.id, slot: SLOT, sah: true, kunci_niat: kunci });
    k.tulis('resit', { kerja: kerja.id, hash: r.hash, cincang: r.cincang });
  }
  k.pemilik('owner.done', {}, false);
  return true;
}

function cadanganContoh(d: Bergantung, pos: Pos[]): Teks | null {
  const terkini = pos[0];
  if (!terkini) return null;
  const masa = new Intl.DateTimeFormat('en-GB', { timeZone: d.zonWaktu, hour: '2-digit', minute: '2-digit', hour12: false }).format(d.kini());
  const hari = hariIni(new Date(terkini.masa), d.zonWaktu);
  const satu = (lang: Lang): string => t(d.mesej[lang], 'notice.checked', { akaun: d.akaun, masa, tarikh: tarikhPanjang(hari, lang) });
  return { ms: satu('ms'), en: satu('en') };
}

async function cadanganSebenar(k: Konteks, baru: Pos[]): Promise<{ teks: Teks; sumber: string } | null> {
  const { d } = k;
  if (!d.ekstrak) return null;
  const hari = hariIni(d.kini(), d.zonWaktu);
  const had = { hariDepanMaks: d.saluran.ekstrak.hari_depan_maks, sebabMaks: d.saluran.ekstrak.sebab_maks, zonWaktu: d.zonWaktu };
  for (const p of baru) {
    if (p.kapsyen.trim() === '') continue;
    let calon: Calon[];
    try {
      calon = await d.ekstrak(p.kapsyen, hari);
    } catch (err) {
      if (!(err instanceof RalatEkstrak)) throw err;
      k.tulis('ralat', { pos: p.id, kod: err.kod });
      if (err.kod === 'had_harian') return null;
      continue;
    }
    const sah = calon.find((c) => masalahCalon(c, p.kapsyen, d.kini(), had).length === 0);
    if (!sah) {
      k.tulis('tiada-tindakan', { pos: p.id, calon: calon.length, masalah: calon.map((c) => masalahCalon(c, p.kapsyen, d.kini(), had)) });
      continue;
    }
    return { teks: { ms: teksNotis(sah, 'ms', d.mesej.ms), en: teksNotis(sah, 'en', d.mesej.en) }, sumber: p.id };
  }
  return null;
}

async function cadangDanLulus(k: Konteks, teks: Teks, sumber: string): Promise<void> {
  const { d } = k;
  const had = Math.min(d.saluran.kelulusan.panjang_maks, d.laman.slot[SLOT]?.panjang_maks ?? 0);
  if ([teks.ms, teks.en].some((s) => [...s].length > had)) {
    k.tulis('tiada-tindakan', { sumber, sebab: `text over ${had} characters` });
    return;
  }
  if (sama(await d.bacaAwam(), teks)) {
    k.tulis('sudah-selaras', { sumber, slot: SLOT });
    return;
  }
  const cadangan = k.tulis('cadangan', { sumber, slot: SLOT, teks });
  const kerja: Kerja = { id: cadangan.id, laman: d.laman.id, slot: SLOT, teks, sumber };
  if (d.laman.jenis === 'contoh') {
    k.tulis('kelulusan', { kerja: kerja.id, status: 'lulus', auto: true });
    await laksana(k, kerja);
    return;
  }
  const { token, rekod } = ciptaKelulusan(d.storKelulusan, kerja, d.kini(), d.saluran.kelulusan.tamat_jam);
  k.tulis('kelulusan', { kerja: kerja.id, status: 'menunggu', tamat: rekod.tamat });
  k.pemilik('owner.approve', { url: `${d.saluran.kelulusan.url_asas}${token}` }, true);
}

export async function larian(d: Bergantung, idLarian: string): Promise<HasilLarian> {
  const k = new Konteks(d, idLarian);
  try {
    if (existsSync(d.laluanHenti)) throw new Dihentikan('selaras');
    const nombor = larianHariIni(d) + 1;
    k.tulis('larian', { nombor, jenis_laman: d.laman.jenis });
    // Intents a crash left open: settle them from the outside (ledger payment line, public site value) first.
    const damai = await damaiTertunggak(d.storNiat, async (kunci, r) =>
      r.pintu === 'selaras-bayar' ? sudahDibayar(d, kunci) : r.jangka === cincangTeks(await d.bacaAwam()),
    );
    if (damai.length > 0) k.tulis('ralat', { kod: 'niat-didamaikan', niat: damai });
    for (const kerja of lulusBelumDilaksana(d.storKelulusan, d.laman.id)) {
      await laksana(k, kerja);
      tandaDilaksana(d.storKelulusan, kerja.id);
    }
    for (const a of d.arahan.filter((x) => x.laman === d.laman.id)) {
      d.notaDiproses(a.id);
      await cadangDanLulus(k, { ms: a.teks, en: a.teks }, `nota:${a.id}`);
    }
    let bacaan: Keluaran | null = null;
    const kunciBayar = d.kunciBayar(nombor);
    const st = await laksanaSekali(d.storNiat, {
      pintu: 'selaras-bayar',
      kunci: kunciBayar,
      laluanHenti: d.laluanHenti,
      kini: d.kini,
      hantar: async () => {
        bacaan = await d.baca(nombor);
      },
      sudahKeluar: async () => sudahDibayar(d, kunciBayar),
    });
    if (st !== 'selesai' || bacaan === null) {
      k.tulis('ralat', { kod: 'bayaran-perlu-semakan', kunci_idempoten: kunciBayar });
      return { rc: 1, jenis: k.jenis };
    }
    bacaan = bacaan as Keluaran;
    k.jenis.push(bacaan.baris.jenis);
    if (bacaan.baris.jenis !== 'bayar' || bacaan.hasil?.jenis !== 'bayar') {
      const tindakan = bacaan.baris.jenis === 'menunggu-pemilik';
      k.pemilik('owner.stopped', { sebab: bacaan.baris.jenis }, tindakan);
      return { rc: bacaan.baris.jenis === 'ralat' ? 1 : 0, jenis: k.jenis };
    }
    const tempoh = dalamTempoh(bacaPos(bacaan.hasil.jawapan).pos, d.kini(), d.tempohPosHari);
    const dilihat = new Set(d.lejar().filter((b) => b.jenis === 'pos' && b.laman === d.laman.id).map((b) => String(b.pos)));
    const baru = tempoh.filter((p) => !dilihat.has(p.id));
    // K34: the ledger keeps id, URL and time; the caption stays in memory for this run only.
    for (const p of baru) k.tulis('pos', { pos: p.id, url: p.url, masa_pos: p.masa, ada_kapsyen: p.kapsyen !== '' });
    const c = d.laman.jenis === 'contoh' ? ((t2) => (t2 ? { teks: t2, sumber: tempoh[0]?.id ?? '' } : null))(cadanganContoh(d, tempoh)) : await cadanganSebenar(k, baru);
    if (!c) {
      k.tulis('tiada-tindakan', { pos_baru: baru.length });
      return { rc: 0, jenis: k.jenis };
    }
    await cadangDanLulus(k, c.teks, c.sumber);
    return { rc: 0, jenis: k.jenis };
  } catch (err) {
    if (!(err instanceof Dihentikan)) throw err;
    k.tulis('ditahan', { pintu: err.pintu });
    return { rc: KOD_HENTI, jenis: k.jenis };
  }
}

/** `selaras undur <job id>` (K15): put back the value that job replaced, through the same door and checks. */
export async function undur(d: Bergantung, idKerja: string, idLarian: string): Promise<HasilLarian> {
  const k = new Konteks(d, idLarian);
  const ubah = d.lejar().find((b) => b.jenis === 'ubah' && b.kerja === idKerja && b.laman === d.laman.id && b.undur !== true);
  if (!ubah) throw new Error(`no change recorded for job ${idKerja}`);
  try {
    const ok = await laksana(k, { id: idKerja, laman: d.laman.id, slot: SLOT, teks: ubah.nilai_lama as Teks, sumber: `undur:${idKerja}` }, true);
    return { rc: ok ? 0 : 1, jenis: k.jenis };
  } catch (err) {
    if (!(err instanceof Dihentikan)) throw err;
    k.tulis('ditahan', { pintu: err.pintu });
    return { rc: KOD_HENTI, jenis: k.jenis };
  }
}
