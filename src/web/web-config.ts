// Web settings live in config/web.json and the demo shop's first state in config/contoh-awal.json (PRD K19).
import { ConfigError, REPO_ROOT, readJson } from '../config.js';

export interface WebConfig {
  port: number;
  host: string;
  asal_awam: string;
  contoh: {
    folder: string;
    had_log_masuk: { cubaan: number; minit: number };
    sesi_jam: number;
    panjang_maks: number;
    cuti_maks: number;
  };
  proksi_dipercayai: string[];
  cloudflare_ip: string[];
  bot_pratonton: string[];
  larang_robot: string[];
  /** Dashboard pages (PRD 5.6): row cap, sites whose captions may show (K34), sample ledger, explorers by network. */
  papan: { baris_maks: number; kapsyen_awam: string[]; contoh_lejar: string; peneroka: Record<string, string>; rangkaian_lalai: 'mainnet' | 'testnet' | 'semua';
    /** The demo video on YouTube; empty keeps the home-page video link hidden until the video is recorded. */
    video_url: string;
    /** Home-page "one run" table: which ledger kinds show, and how many lines. */
    utama: { jenis: string[]; maks: number } };
}

export interface Dwibahasa {
  en: string;
  ms: string;
}

export interface Cuti {
  tarikh: string;
  sebab: Dwibahasa;
}

export interface TetapanContoh {
  nama: string;
  tagline: Dwibahasa;
  waktu: { hari: Dwibahasa; jam: string }[];
  notice: Dwibahasa;
  closures: Cuti[];
  dikemas?: string;
}

function obj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function need(ok: boolean, file: string, what: string): void {
  if (!ok) throw new ConfigError(`config/${file}: ${what}`);
}

function bulat(v: unknown): boolean {
  return typeof v === 'number' && Number.isInteger(v) && v > 0;
}

function senaraiTeks(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string' && x.length > 0);
}

export function checkWeb(v: unknown, file = 'web.json'): WebConfig {
  need(obj(v), file, 'must be an object');
  const c = v as Record<string, unknown>;
  need(bulat(c.port), file, 'port must be a positive integer');
  need(typeof c.host === 'string', file, 'host must be text');
  need(typeof c.asal_awam === 'string' && c.asal_awam.startsWith('https://'), file, 'asal_awam must be an https origin');
  const k = c.contoh as Record<string, unknown>;
  need(obj(k), file, 'contoh must be an object');
  need(typeof k.folder === 'string' && k.folder.length > 0, file, 'contoh.folder must be text');
  const h = k.had_log_masuk as Record<string, unknown>;
  need(obj(h) && bulat(h.cubaan) && bulat(h.minit), file, 'contoh.had_log_masuk needs cubaan and minit');
  need(bulat(k.sesi_jam) && bulat(k.panjang_maks) && bulat(k.cuti_maks), file, 'contoh limits must be positive integers');
  for (const key of ['proksi_dipercayai', 'cloudflare_ip', 'bot_pratonton', 'larang_robot']) {
    need(senaraiTeks(c[key]), file, `${key} must be a list of text`);
  }
  const p = c.papan as Record<string, unknown>;
  need(obj(p) && bulat(p.baris_maks) && senaraiTeks(p.kapsyen_awam) && typeof p.contoh_lejar === 'string', file, 'papan needs baris_maks, kapsyen_awam and contoh_lejar');
  need(['mainnet', 'testnet', 'semua'].includes(p.rangkaian_lalai as string), file, 'papan.rangkaian_lalai must be mainnet, testnet or semua');
  need(obj(p.peneroka) && Object.values(p.peneroka).every((u) => typeof u === 'string' && u.startsWith('https://')), file, 'papan.peneroka must map networks to https links');
  need(obj(p.utama) && senaraiTeks((p.utama as Record<string, unknown>).jenis) && bulat((p.utama as Record<string, unknown>).maks), file, 'papan.utama needs jenis (ledger kinds) and maks');
  need(p.video_url === '' || (typeof p.video_url === 'string' && p.video_url.startsWith('https://')), file, 'papan.video_url must be empty or an https link');
  return v as unknown as WebConfig;
}

function dwi(v: unknown): v is Dwibahasa {
  return obj(v) && typeof v.en === 'string' && typeof v.ms === 'string';
}

export function checkTetapan(v: unknown, file = 'contoh-awal.json'): TetapanContoh {
  need(obj(v), file, 'must be an object');
  const t = v as Record<string, unknown>;
  need(typeof t.nama === 'string' && t.nama.length > 0, file, 'nama must be text');
  need(dwi(t.tagline) && dwi(t.notice), file, 'tagline and notice need en and ms');
  need(Array.isArray(t.waktu) && t.waktu.every((w) => obj(w) && dwi(w.hari) && typeof w.jam === 'string'), file, 'waktu rows need hari and jam');
  need(Array.isArray(t.closures) && t.closures.every((c) => obj(c) && typeof c.tarikh === 'string' && dwi(c.sebab)), file, 'closures rows need tarikh and sebab');
  return v as unknown as TetapanContoh;
}

export function loadWeb(root = REPO_ROOT): WebConfig {
  return checkWeb(readJson('web.json', root));
}

export function loadTetapanAwal(root = REPO_ROOT): TetapanContoh {
  return checkTetapan(readJson('contoh-awal.json', root));
}
