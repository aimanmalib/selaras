// One "Try it" run (PRD 5.6, red-team R4 and R6): a job that the page polls, never one long request.
// Steps: price check, payment (fresh only while the daily budget lasts, otherwise the last paid read from the ledger),
// a notice built from that read by a fixed template (no model), the write through the vault driver, the public check,
// and the spending rule test. Steps hold text keys and values, not sentences, so /cuba and /ms/cuba read the same job.
import { randomBytes } from 'node:crypto';
import type { Bajet } from '../config.js';
import { format, type Lang, type Messages } from '../i18n.js';
import { tulisSlot } from '../laman/pandu.js';
import type { PanduLaman } from '../laman/pandu-jenis.js';
import type { Baris } from '../lejar/lejar.js';
import { RalatPeti } from '../peti/ralat.js';
import type { Peti } from '../peti/sesi.js';
import type { CubaConfig, PemanduCuba } from './cuba-config.js';

export const ID_LANGKAH = ['quote', 'pay', 'propose', 'vault', 'verify', 'rule'] as const;
export type IdLangkah = (typeof ID_LANGKAH)[number];
export type Keadaan = 'tunggu' | 'jalan' | 'ok' | 'langkau' | 'gagal';

export interface Langkah {
  id: IdLangkah;
  keadaan: Keadaan;
  kunci: string | null;
  nilai: Record<string, string>;
  /** Explorer link or in-site path; only https or "/" links are ever set. */
  pautan: string | null;
}

export interface KerjaCuba {
  id: string;
  mula: string;
  tamat: string | null;
  status: 'jalan' | 'siap' | 'gagal';
  pemandu: PemanduCuba;
  langkah: Langkah[];
  notis: Record<Lang, string> | null;
}

/** A vault driver ready for one run, and the site's public settings read used for the check (K6: never the session). */
export interface PemanduSedia {
  jenis: PemanduCuba;
  peti: Peti;
  pandu: PanduLaman;
  bacaAwam(slot: string): Promise<Record<string, string>>;
}

export interface BacaanBerbayar {
  masa: string;
  hash: string;
  harga: number;
}

export interface DepsCuba {
  cfg: CubaConfig;
  bajet: Bajet;
  /** Price caps from config/sumber.json: the routine read and the read kept above the card rule. */
  harga: { baca: number; dalam: number };
  panjangMaks: number;
  cubaSemulaSaat: number;
  mesej: Record<Lang, Messages>;
  bacaLejar: () => Baris[];
  pautanHash: (b: Baris) => string | null;
  pemandu: () => Promise<PemanduSedia>;
  /** A fresh paid read; null until the paid path is wired for try-it runs (P6b-b). */
  bacaBerbayar: (() => Promise<BacaanBerbayar>) | null;
  jam: () => number;
}

const HASH = /^0x[0-9a-fA-F]{64}$/;
const usd = (n: number): string => `$${n.toFixed(3)}`;
const pendek = (h: string): string => `${h.slice(0, 10)}…${h.slice(-6)}`;
export const masaUtc = (iso: string): string => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

/**
 * The newest mainnet payment with a real hash. Testnet lines are never shown as a paid read, and neither is a spending-limit
 * test payment: that read was of another account, not the shop's posts (decision 0027).
 */
export function bacaanTerakhir(baris: readonly Baris[]): Baris | null {
  const ada = baris.filter((b) => b.jenis === 'bayar' && b.rangkaian === 'celo' && b.ujian_had !== true && typeof b.hash === 'string' && HASH.test(b.hash));
  return ada.sort((a, b) => b.masa.localeCompare(a.masa))[0] ?? null;
}

/**
 * Agent Vault's newest answer to a rule test: a refusal (only measured refusals are written as ditolak-had, decision
 * 0018) or a wallet-A mainnet payment it held for the owner during a rule test (decision 0028).
 */
export function penolakanTerakhir(baris: readonly Baris[]): Baris | null {
  const ditahan = (b: Baris): boolean => b.jenis === 'menunggu-pemilik' && b.ujian_had === true && b.dompet === 'A' && b.sandbox === false;
  return baris.filter((b) => b.jenis === 'ditolak-had' || ditahan(b)).sort((a, b) => b.masa.localeCompare(a.masa))[0] ?? null;
}

/** The notice text: a fixed template filled from the paid read, cut to the slot limit (R6). */
export function binaNotis(mesej: Record<Lang, Messages>, bacaan: { masa: string; hash: string } | null, kini: string, panjang: number): Record<Lang, string> {
  const satu = (lang: Lang): string => {
    const teks = bacaan
      ? format(mesej[lang]['cuba.notice_paid'] ?? '', { masa: masaUtc(bacaan.masa), hash: pendek(bacaan.hash) })
      : format(mesej[lang]['cuba.notice_none'] ?? '', { masa: masaUtc(kini) });
    return [...teks].slice(0, panjang).join('');
  };
  return { ms: satu('ms'), en: satu('en') };
}

export class StorCuba {
  private readonly kerja = new Map<string, KerjaCuba>();
  private aktif = 0;
  private belanja = { hari: '', jumlah: 0 };

  constructor(
    private readonly cfg: CubaConfig,
    private readonly jam: () => number,
  ) {}

  get(id: string): KerjaCuba | undefined {
    return this.kerja.get(id);
  }

  /** Budget left today for fresh paid reads (in memory; a restart starts the day again, decision 0019). */
  bolehBelanja(harga: number): boolean {
    const hari = new Date(this.jam()).toISOString().slice(0, 10);
    if (this.belanja.hari !== hari) this.belanja = { hari, jumlah: 0 };
    return this.cfg.bajet_baca_sehari > 0 && this.belanja.jumlah + harga <= this.cfg.bajet_baca_sehari + 1e-9;
  }

  catatBelanja(harga: number): void {
    this.belanja.jumlah += harga;
  }

  /** Starts a job, or returns null when the configured number of runs is already going. */
  cipta(pemandu: PemanduCuba): KerjaCuba | null {
    if (this.aktif >= this.cfg.serentak_maks) return null;
    this.sapu();
    this.aktif += 1;
    const k: KerjaCuba = {
      id: randomBytes(9).toString('base64url'),
      mula: new Date(this.jam()).toISOString(),
      tamat: null,
      status: 'jalan',
      pemandu,
      langkah: ID_LANGKAH.map((id) => ({ id, keadaan: 'tunggu', kunci: null, nilai: {}, pautan: null })),
      notis: null,
    };
    this.kerja.set(k.id, k);
    return k;
  }

  selesai(k: KerjaCuba): void {
    if (k.tamat !== null) return;
    this.aktif -= 1;
    for (const l of k.langkah) if (l.keadaan === 'jalan' || l.keadaan === 'tunggu') Object.assign(l, { keadaan: 'gagal', kunci: 'cuba.r_timeout', nilai: {} });
    k.tamat = new Date(this.jam()).toISOString();
    k.status = k.langkah.some((l) => l.keadaan === 'gagal') ? 'gagal' : 'siap';
  }

  private sapu(): void {
    const had = this.jam() - this.cfg.simpan_minit * 60_000;
    for (const [id, k] of this.kerja) if (k.tamat !== null && Date.parse(k.tamat) < had) this.kerja.delete(id);
    while (this.kerja.size >= this.cfg.simpan_kerja) {
      const lama = [...this.kerja.values()].find((k) => k.tamat !== null);
      if (!lama) break;
      this.kerja.delete(lama.id);
    }
  }
}

function set(k: KerjaCuba, id: IdLangkah, keadaan: Keadaan, kunci: string | null = null, nilai: Record<string, string> = {}, pautan: string | null = null): void {
  const l = k.langkah.find((x) => x.id === id);
  if (l) Object.assign(l, { keadaan, kunci, nilai, pautan: pautan !== null && (pautan.startsWith('https://') || pautan.startsWith('/')) ? pautan : null });
}

function kodRalat(err: unknown): string {
  if (err instanceof RalatPeti) return err.kod;
  const kod = typeof err === 'object' && err !== null ? (err as { kod?: unknown; code?: unknown }).kod ?? (err as { code?: unknown }).code : undefined;
  return typeof kod === 'string' && /^[a-z_]{1,40}$/.test(kod) ? kod : 'unexpected';
}

async function langkahBayar(d: DepsCuba, stor: StorCuba, k: KerjaCuba): Promise<{ masa: string; hash: string } | null> {
  set(k, 'pay', 'jalan');
  if (d.bacaBerbayar && stor.bolehBelanja(d.harga.baca)) {
    try {
      const b = await d.bacaBerbayar();
      stor.catatBelanja(b.harga);
      set(k, 'pay', 'ok', 'cuba.r_pay_new', { harga: usd(b.harga), hash: pendek(b.hash), masa: masaUtc(b.masa) });
      return b;
    } catch {
      // A failed fresh read falls back to the last one below; nothing was spent if the payment did not settle.
    }
  }
  const akhir = bacaanTerakhir(d.bacaLejar());
  if (!akhir) {
    set(k, 'pay', 'langkau', 'cuba.r_pay_none');
    return null;
  }
  const hash = akhir.hash as string;
  set(k, 'pay', 'langkau', 'cuba.r_pay_last', { masa: masaUtc(akhir.masa), hash: pendek(hash) }, d.pautanHash(akhir));
  return { masa: akhir.masa, hash };
}

async function langkahPeti(d: DepsCuba, k: KerjaCuba, notis: Record<Lang, string>): Promise<void> {
  set(k, 'vault', 'jalan');
  let p: PemanduSedia;
  try {
    p = await d.pemandu();
    const hasil = await tulisSlot(p.peti, p.pandu, d.cfg.slot, notis, d.panjangMaks);
    if (!hasil.ok) throw Object.assign(new Error(hasil.kod_ralat ?? 'unexpected'), { kod: hasil.kod_ralat ?? 'unexpected' });
    const selepas = hasil.rekod.tangkapan.selepas;
    const buta = hasil.rekod.buta && selepas?.hitam === true;
    set(k, 'vault', buta ? 'ok' : 'gagal', buta ? 'cuba.r_vault' : 'cuba.r_vault_seen', {
      token: String(hasil.rekod.isian.token_log_masuk), sha: (selepas?.sha256 ?? '').slice(0, 12),
    });
    if (!buta) return set(k, 'verify', 'langkau', 'cuba.r_verify_skip');
  } catch (err) {
    const kod = kodRalat(err);
    const kunci = `peti.${kod}` in d.mesej.en ? `peti.${kod}` : 'cuba.r_vault_fail';
    set(k, 'vault', 'gagal', kunci, { kod, saat: String(d.cubaSemulaSaat) });
    return set(k, 'verify', 'langkau', 'cuba.r_verify_skip');
  }
  set(k, 'verify', 'jalan');
  try {
    const awam = await p.bacaAwam(d.cfg.slot);
    const sama = awam.ms === notis.ms && awam.en === notis.en;
    set(k, 'verify', sama ? 'ok' : 'gagal', sama ? 'cuba.r_verify' : 'cuba.r_verify_fail');
  } catch {
    set(k, 'verify', 'gagal', 'cuba.r_verify_fail');
  }
}

function langkahHad(d: DepsCuba, k: KerjaCuba): void {
  const tolak = penolakanTerakhir(d.bacaLejar());
  const had = usd(d.bajet.had_kad_agent_vault.per_bayaran);
  const nilai = { harga: usd(tolak && typeof tolak.harga === 'number' ? tolak.harga : d.harga.dalam), had };
  const kunci = tolak?.jenis === 'menunggu-pemilik' ? 'cuba.r_rule_held' : 'cuba.r_rule_enforced';
  if (tolak) set(k, 'rule', 'ok', kunci, { ...nilai, masa: masaUtc(tolak.masa) }, '/bukti#had');
  else set(k, 'rule', 'langkau', 'cuba.r_rule_configured', nilai);
}

/** Runs every step of one job. Never throws: a failure is a step state the page shows. Ends within had_masa_saat. */
export async function jalankanCuba(d: DepsCuba, stor: StorCuba, k: KerjaCuba): Promise<void> {
  const kerja = (async () => {
    const perBayaran = d.bajet.had_kad_agent_vault.per_bayaran;
    set(k, 'quote', d.harga.baca <= perBayaran ? 'ok' : 'gagal', 'cuba.r_quote', { harga: usd(d.harga.baca), had: usd(perBayaran) });
    const bacaan = await langkahBayar(d, stor, k);
    k.notis = binaNotis(d.mesej, bacaan, new Date(d.jam()).toISOString(), d.panjangMaks);
    set(k, 'propose', 'ok', 'cuba.r_propose');
    await langkahPeti(d, k, k.notis);
    langkahHad(d, k);
  })().catch(() => undefined);
  let pemasa: NodeJS.Timeout | undefined;
  const tamat = new Promise<void>((selesai) => {
    pemasa = setTimeout(selesai, d.cfg.had_masa_saat * 1000);
  });
  await Promise.race([kerja, tamat]);
  clearTimeout(pemasa);
  stor.selesai(k);
}
