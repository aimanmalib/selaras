// Data behind the dashboard pages (PRD 5.6, R8): the public ledger view, one job, and the proof table.
// Pure functions over ledger lines and config, so the pages and their tests share one source.
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { ConfigError, REPO_ROOT, readJson } from '../config.js';
import { JENIS_BARIS, baca, type Baris, type JenisBaris } from '../lejar/lejar.js';
import type { WebConfig } from './web-config.js';

/** Fields that carry text from a source post. Shown only for sites listed in papan.kapsyen_awam (K34). */
const MEDAN_KAPSYEN = ['kapsyen', 'petikan', 'teks_sumber'] as const;

export interface LejarAwam {
  baris: Baris[];
  /** True when the real ledger is empty and the page shows the labelled sample instead. */
  contoh: boolean;
}

/** Which network's lines the ledger page shows. Mainnet is the default view; sandbox lines sit behind "testnet". */
export const RANGKAIAN_TAPIS = ['mainnet', 'testnet', 'semua'] as const;
export type RangkaianTapis = (typeof RANGKAIAN_TAPIS)[number];

export interface Tapisan {
  rangkaian?: RangkaianTapis;
  jenis?: JenisBaris;
  laman?: string;
  hari?: string;
}

export function awam(b: Baris, web: WebConfig): Baris {
  if (web.papan.kapsyen_awam.includes(b.laman)) return b;
  return Object.fromEntries(Object.entries(b).filter(([kunci]) => !(MEDAN_KAPSYEN as readonly string[]).includes(kunci))) as Baris;
}

export function bacaContoh(web: WebConfig, root = REPO_ROOT): Baris[] {
  const v = readJson(web.papan.contoh_lejar, root);
  if (!Array.isArray(v)) throw new ConfigError(`config/${web.papan.contoh_lejar}: must be a list of ledger lines`);
  return v as Baris[];
}

/** Newest first, filtered for the public. Falls back to the labelled sample when nothing has been written yet. */
export function lejarAwam(folder: string, web: WebConfig, root = REPO_ROOT): LejarAwam {
  const sebenar = baca(folder);
  const contoh = sebenar.length === 0;
  const baris = (contoh ? bacaContoh(web, root) : sebenar).map((b) => awam(b, web));
  return { baris: baris.sort((a, b) => b.masa.localeCompare(a.masa)), contoh };
}

/** Reads ?jenis=&laman=&hari= and drops anything that is not a known value. */
export function bacaTapisan(q: Record<string, unknown>): Tapisan {
  const t: Tapisan = {};
  if (typeof q.rangkaian === 'string' && (RANGKAIAN_TAPIS as readonly string[]).includes(q.rangkaian)) t.rangkaian = q.rangkaian as RangkaianTapis;
  if (typeof q.jenis === 'string' && (JENIS_BARIS as readonly string[]).includes(q.jenis)) t.jenis = q.jenis as JenisBaris;
  if (typeof q.laman === 'string' && /^[a-z0-9-]{1,40}$/.test(q.laman)) t.laman = q.laman;
  if (typeof q.hari === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.hari)) t.hari = q.hari;
  return t;
}

export function tapisLejar(baris: readonly Baris[], t: Tapisan, maks: number): Baris[] {
  return baris
    .filter((b) => padanRangkaian(b, t.rangkaian))
    .filter((b) => (!t.jenis || b.jenis === t.jenis) && (!t.laman || b.laman === t.laman) && (!t.hari || b.masa.startsWith(t.hari)))
    .slice(0, maks);
}

function padanRangkaian(b: Baris, r: RangkaianTapis | undefined): boolean {
  if (r === undefined || r === 'semua') return true;
  return (r === 'testnet') === (b.sandbox === true);
}

/**
 * Text key for an error code on a ledger line: a sentence a visitor can read, never the raw code.
 * Order: kod.<code>, then the Agent Vault refusal text peti.<code>, then kod.http for any http_<n>, else kod._lain.
 */
export function kunciKod(kod: unknown, ada: (kunci: string) => boolean): string {
  const k = String(kod);
  for (const kunci of [`kod.${k}`, `peti.${k}`]) if (/^[a-z0-9_]{1,60}$/.test(k) && ada(kunci)) return kunci;
  return /^http_\d{3}$/.test(k) ? 'kod.http' : 'kod._lain';
}

export interface Ringkasan {
  bayar: number;
  sah: number;
  had: number;
}

/** The three live numbers: x402 payments with a hash, verified jobs, limit refusals. Sandbox lines do not count. */
export function ringkasan(baris: readonly Baris[]): Ringkasan {
  const benar = baris.filter((b) => b.sandbox !== true);
  return {
    bayar: benar.filter((b) => b.jenis === 'bayar' && typeof b.hash === 'string').length,
    sah: benar.filter((b) => b.jenis === 'sah').length,
    had: benar.filter((b) => b.jenis === 'ditolak-had').length,
  };
}

/** Link for a transaction hash on the explorer of its network; null when the network has no explorer configured. */
export function pautanHash(b: Baris, web: WebConfig): string | null {
  if (typeof b.hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(b.hash)) return null;
  const rangkaian = typeof b.rangkaian === 'string' ? b.rangkaian : 'celo';
  const asas = web.papan.peneroka[rangkaian];
  return asas ? asas + b.hash : null;
}

/** Home-page "one run" table: real mainnet lines of the configured kinds, newest first. Sample and sandbox lines never show. */
export function barisUtama(l: LejarAwam, jenis: readonly string[], maks: number): Baris[] {
  if (l.contoh) return [];
  return l.baris.filter((b) => b.sandbox !== true && (b.rangkaian === undefined || b.rangkaian === 'celo') && jenis.includes(b.jenis)).slice(0, maks);
}

/** Every line of one job, oldest first. */
export function barisKerja(baris: readonly Baris[], id: string): Baris[] {
  return baris.filter((b) => b.kerja === id).sort((a, b) => a.masa.localeCompare(b.masa));
}

/** Days that have lines, newest first, for the day filter. */
export function hariLejar(baris: readonly Baris[]): string[] {
  return [...new Set(baris.map((b) => b.masa.slice(0, 10)))].sort().reverse();
}

// ---- Proof table (/bukti) ----

export type SyaratBukti =
  | { fail: string }
  | { lejar: JenisBaris; mainnet?: boolean }
  | { atribusi: true }
  | { lihat: true }
  | { luar: true }
  | { tiada: true };

export interface BarisBukti {
  id: string;
  kumpulan: 'trek' | 'umum';
  syarat: SyaratBukti;
  /** `repo:<path>` for a file in the repo, a site path, an absolute URL, or null when nothing exists yet. */
  pautan: string | null;
}

export interface Bukti {
  repo: string;
  baris: BarisBukti[];
}

export type StatusBukti = 'ada' | 'belum' | 'lihat';

export function checkBukti(v: unknown, file = 'bukti.json'): Bukti {
  const b = v as Bukti;
  if (typeof b !== 'object' || b === null || typeof b.repo !== 'string' || !Array.isArray(b.baris)) throw new ConfigError(`${file}: needs repo and baris`);
  for (const r of b.baris) {
    if (!/^[TU]\d$/.test(r.id) || !['trek', 'umum'].includes(r.kumpulan) || typeof r.syarat !== 'object') throw new ConfigError(`${file}: bad row ${String(r.id)}`);
  }
  return b;
}

export function loadBukti(root = REPO_ROOT): Bukti {
  return checkBukti(readJson('bukti.json', root));
}

function failAda(root: string, rel: string): boolean {
  const p = path.join(root, rel);
  if (!existsSync(p)) return false;
  return statSync(p).isDirectory() ? readdirSync(p).length > 0 : statSync(p).size > 0;
}

/** Recorded only when the evidence itself exists: a non-empty proof file, a real ledger line, or the configured tag. */
export function statusBukti(r: BarisBukti, baris: readonly Baris[], kodAtribusi: string | null, root = REPO_ROOT): StatusBukti {
  const s = r.syarat;
  if ('lihat' in s) return 'lihat';
  if ('tiada' in s) return 'belum';
  // A public post outside the repo (T6): recorded once its https link is in config, never before.
  if ('luar' in s) return typeof r.pautan === 'string' && r.pautan.startsWith('https://') ? 'ada' : 'belum';
  if ('atribusi' in s) return kodAtribusi ? 'ada' : 'belum';
  if ('fail' in s) return failAda(root, s.fail) ? 'ada' : 'belum';
  const padan = baris.filter((b) => b.jenis === s.lejar && b.sandbox !== true && (!s.mainnet || b.rangkaian === undefined || b.rangkaian === 'celo'));
  return padan.length > 0 ? 'ada' : 'belum';
}

export function urlBukti(pautan: string | null, repo: string): string | null {
  if (pautan === null) return null;
  if (pautan.startsWith('repo:')) return pautan === 'repo:' ? repo : `${repo}/tree/main/${pautan.slice(5)}`;
  return pautan;
}
