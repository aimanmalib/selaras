// Loads the editable values in config/*.json. Code reads values; it does not hold them (PRD K19).
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { masalahPandu, type PanduLaman } from './laman/pandu-jenis.js';
import { JENIS_PAYLOAD3, masalahPayload3 } from './laman/payload3.js';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Expand a leading `~/` to the home folder; other paths are resolved as given. */
export function kembangRumah(p: string, rumah = os.homedir()): string {
  return path.resolve(p === '~' ? rumah : p.startsWith('~/') ? path.join(rumah, p.slice(2)) : p);
}

/** True when `p` is `dir` itself or inside it (after resolving `..`). */
export function diBawah(p: string, dir: string): boolean {
  const rel = path.relative(path.resolve(dir), path.resolve(p));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export interface HomeBuy {
  mainnet: string;
  sandbox: string;
}

/** The two BUY_HOME folders as absolute paths: `~/` from the home folder, relative ones from the repository root. */
export function homeBuy(b: Pick<Bajet['dompet_b'], 'home' | 'home_sandbox'>, root = REPO_ROOT, rumah = os.homedir()): HomeBuy {
  const mutlak = (p: string): string => (p === '~' || p.startsWith('~/') ? kembangRumah(p, rumah) : path.resolve(root, p));
  return { mainnet: mutlak(b.home), sandbox: mutlak(b.home_sandbox) };
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export interface Rantaian {
  rantai_id: number;
  nama: string;
  rpc: string[];
  kod_atribusi: string | null;
  dompet_ejen: string;
  dompet_peti: string | null;
  registri_identiti: string;
  id_ejen: number | null;
  usdt_kontrak: string;
  usdt_perpuluhan: number;
  penerima_buy: string;
  /** The address the x402 facilitator settles from (GET https://api.x402.celo.org/supported, `signers`); verify checks every payment against it. */
  fasilitator_x402: string;
  /** Where the agent key file lives on the host (`~/` or absolute, never inside the repo). Only src/rantaian/tandatangan.ts opens it. */
  laluan_kunci: string;
}

/** Text and links of the ERC-8004 registration file served at /agent.json (config/ejen.json). */
export interface Kad {
  nama: string;
  keterangan: string;
  imej: string;
  uri_kad: string;
  laman: string;
  x402: boolean;
  amanah: string[];
}

export interface Bajet {
  mata_wang: string;
  had_kad_agent_vault: { per_bayaran: number; mingguan: number; tiga_puluh_hari: number };
  kuota_dompet_a: { bayaran: number; hari_berguling: number };
  dasar_dompet: 'av-dahulu';
  dompet_b: {
    akaun: string;
    akaun_sandbox: string;
    had_harian: number;
    token: Token;
    token_sandbox: Token;
    /** BUY_HOME for mainnet (holds the imported agent key): `~/…` or `/…`, outside the repository. */
    home: string;
    /** BUY_HOME for the sandbox account, relative to the repository (or absolute). */
    home_sandbox: string;
  };
  agent_vault: { proksi: string; laluan_bayar: string; had_masa_saat: number };
  lejar: { folder: string };
}

export type Token = 'USDC' | 'USDT' | 'USAT';
const TOKENS: readonly string[] = ['USDC', 'USDT', 'USAT'];

/**
 * Test sources, never read on a normal run: `ujian-had` the per-payment limit read, `ujian-penjual` a seller the owner
 * has not approved (Agent Vault's seller rule), `ujian-had-bayaran` a read priced well above the per-payment rule.
 */
export const PERANAN_UJIAN = ['ujian-had', 'ujian-penjual', 'ujian-had-bayaran'] as const;
export type PerananUjian = (typeof PERANAN_UJIAN)[number];

export interface Sumber {
  gerbang_buy: string;
  sumber: { id: string; laluan: string; harga_maks: number; peranan?: PerananUjian; input_lalai?: unknown }[];
  /** First paid read: routes tried in this order, the next only after an unsettled 503 or a catalogue `available: false`. */
  bayaran_pertama?: { katalog: string; urutan: string[] };
  /** A cheap route from another provider, used only by `read-test --smoke` in the sandbox to prove the payment path. */
  uji_sandbox?: { id: string; laluan: string; harga_maks: number; input: unknown };
  tempoh_pos_hari: number;
}

export interface Model {
  model: string;
  panggilan_maks_sehari: number;
}

export interface Jadual {
  zon_waktu: string;
  larian: string[];
  pemeriksa_minit: number;
  tamat: string;
}

export interface Laman {
  id: string;
  nama: string;
  jenis: string;
  panggil_model: boolean;
  slot: Record<string, { panjang_maks: number }>;
  pandu?: PanduLaman;
}

export interface PetiConfig {
  tunggu_ms: number;
  cuba_semula_saat: number;
  /** Package name the vault factory imports at run time (installed by `npm run av:pasang`, outside the lockfile). */
  sdk_modul: string;
  /** Agent Vault proxy, used when SELF_AGENT_PAY_PROXY_URL is unset. */
  proxy_url: string;
  /** Notice the live sample-site check writes, per language; `{masa}` = the run's time. */
  hidup_contoh: Record<string, string>;
}

export function readJson(file: string, root = REPO_ROOT): unknown {
  const full = path.join(root, 'config', file);
  try {
    return JSON.parse(readFileSync(full, 'utf8')) as unknown;
  } catch (err) {
    throw new ConfigError(`config/${file}: ${(err as Error).message}`);
  }
}

function need(ok: boolean, file: string, what: string): void {
  if (!ok) throw new ConfigError(`config/${file}: ${what}`);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function positive(v: unknown): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

export function checkRantaian(v: unknown, file = 'rantaian.json'): Rantaian {
  need(isObject(v), file, 'must be an object');
  const r = v as Record<string, unknown>;
  need(r.rantai_id === 42220, file, 'rantai_id must be 42220 (Celo mainnet)');
  need(Array.isArray(r.rpc) && r.rpc.length > 0 && r.rpc.every((u) => typeof u === 'string' && u.startsWith('https://')), file, 'rpc must list https URLs');
  for (const key of ['dompet_ejen', 'registri_identiti', 'usdt_kontrak', 'penerima_buy', 'fasilitator_x402']) {
    need(typeof r[key] === 'string' && ADDRESS.test(r[key]), file, `${key} must be a 0x address`);
  }
  need(r.dompet_peti === null || (typeof r.dompet_peti === 'string' && ADDRESS.test(r.dompet_peti)), file, 'dompet_peti must be null or a 0x address');
  need(r.kod_atribusi === null || (typeof r.kod_atribusi === 'string' && r.kod_atribusi.trim() !== ''), file, 'kod_atribusi must be null or a code');
  need(r.id_ejen === null || (Number.isInteger(r.id_ejen) && (r.id_ejen as number) >= 0), file, 'id_ejen must be null or an integer');
  need(Number.isInteger(r.usdt_perpuluhan) && (r.usdt_perpuluhan as number) >= 0 && (r.usdt_perpuluhan as number) <= 36, file, 'usdt_perpuluhan must be a whole number of decimals');
  const k = r.laluan_kunci;
  need(typeof k === 'string' && (k.startsWith('~/') || k.startsWith('/')), file, 'laluan_kunci must start with ~/ or /');
  need(!diBawah(kembangRumah(k as string), REPO_ROOT), file, 'laluan_kunci must be outside the repository');
  return v as Rantaian;
}

export function checkKad(v: unknown, file = 'ejen.json'): Kad {
  need(isObject(v), file, 'must be an object');
  const k = v as Record<string, unknown>;
  for (const key of ['nama', 'keterangan']) need(typeof k[key] === 'string' && k[key].trim() !== '', file, `${key} must be text`);
  for (const key of ['imej', 'uri_kad', 'laman']) need(typeof k[key] === 'string' && k[key].startsWith('https://'), file, `${key} must be an https URL`);
  need(typeof k.x402 === 'boolean', file, 'x402 must be true or false');
  need(Array.isArray(k.amanah) && k.amanah.every((a) => typeof a === 'string'), file, 'amanah must list trust models');
  return v as Kad;
}

export function checkBajet(v: unknown, file = 'bajet.json'): Bajet {
  need(isObject(v), file, 'must be an object');
  const b = v as Record<string, unknown>;
  const had = b.had_kad_agent_vault;
  need(isObject(had) && positive(had.per_bayaran) && positive(had.mingguan) && positive(had.tiga_puluh_hari), file, 'had_kad_agent_vault needs three positive limits');
  const h = had as Bajet['had_kad_agent_vault'];
  need(h.per_bayaran <= h.mingguan && h.mingguan <= h.tiga_puluh_hari, file, 'limits must grow: per payment <= weekly <= 30 days');
  const kuota = b.kuota_dompet_a;
  need(isObject(kuota) && Number.isInteger(kuota.bayaran) && Number.isInteger(kuota.hari_berguling), file, 'kuota_dompet_a needs whole numbers');
  need(b.dasar_dompet === 'av-dahulu', file, 'dasar_dompet must be av-dahulu');
  const db = b.dompet_b;
  need(
    isObject(db) && typeof db.akaun === 'string' && typeof db.akaun_sandbox === 'string' && positive(db.had_harian) &&
      TOKENS.includes(db.token as string) && TOKENS.includes(db.token_sandbox as string),
    file,
    'dompet_b needs akaun, akaun_sandbox, a positive had_harian and tokens USDC, USDT or USAT',
  );
  const d = db as Record<string, unknown>;
  need(
    typeof d.home === 'string' && /^(~\/|\/)/.test(d.home) && typeof d.home_sandbox === 'string' && d.home_sandbox !== '',
    file,
    'dompet_b needs home (starting ~/ or /) and home_sandbox',
  );
  const homes = homeBuy(d as unknown as Bajet['dompet_b']);
  need(!diBawah(homes.mainnet, REPO_ROOT), file, 'dompet_b.home must be outside the repository (it holds the imported key)');
  need(homes.mainnet !== homes.sandbox, file, 'dompet_b.home and home_sandbox must be different folders');
  const av = b.agent_vault;
  need(
    isObject(av) && typeof av.proksi === 'string' && av.proksi.startsWith('https://') && typeof av.laluan_bayar === 'string' &&
      av.laluan_bayar.startsWith('/') && positive(av.had_masa_saat),
    file,
    'agent_vault needs an https proksi, a laluan_bayar path and had_masa_saat',
  );
  need(isObject(b.lejar) && typeof b.lejar.folder === 'string' && b.lejar.folder !== '', file, 'lejar.folder must be a path');
  return v as Bajet;
}

export function checkSumber(v: unknown, file = 'sumber.json'): Sumber {
  need(isObject(v), file, 'must be an object');
  const s = v as Record<string, unknown>;
  need(typeof s.gerbang_buy === 'string' && s.gerbang_buy.startsWith('https://'), file, 'gerbang_buy must be an https URL');
  need(Array.isArray(s.sumber) && s.sumber.length > 0, file, 'sumber must list at least one source');
  for (const item of s.sumber as unknown[]) {
    need(isObject(item) && typeof item.id === 'string' && positive(item.harga_maks), file, 'each source needs id and harga_maks');
    const laluan = (item as Record<string, unknown>).laluan;
    need(typeof laluan === 'string' && /^\/v1\/[a-z0-9/-]+$/.test(laluan), file, 'each source needs a gateway path laluan under /v1/');
    const peranan = (item as Record<string, unknown>).peranan;
    need(peranan === undefined || (PERANAN_UJIAN as readonly unknown[]).includes(peranan), file, `peranan may only be one of ${PERANAN_UJIAN.join(', ')}`);
  }
  const u = s.uji_sandbox;
  need(
    u === undefined || (isObject(u) && typeof u.id === 'string' && typeof u.laluan === 'string' && u.laluan.startsWith('/v1/') && positive(u.harga_maks) && 'input' in u),
    file,
    'uji_sandbox needs id, laluan under /v1/, harga_maks and input',
  );
  const bp = s.bayaran_pertama;
  if (bp !== undefined) {
    need(isObject(bp) && typeof bp.katalog === 'string' && bp.katalog.startsWith('https://'), file, 'bayaran_pertama.katalog must be an https URL');
    const urutan = (bp as Record<string, unknown>).urutan;
    const biasa = (s.sumber as Record<string, unknown>[]).filter((x) => x.peranan === undefined).map((x) => x.id);
    need(Array.isArray(urutan) && urutan.length > 0 && urutan.every((x) => biasa.includes(x)) && new Set(urutan).size === urutan.length, file, 'bayaran_pertama.urutan must list distinct routine source ids');
  }
  need(Number.isInteger(s.tempoh_pos_hari) && (s.tempoh_pos_hari as number) > 0, file, 'tempoh_pos_hari must be a whole number of days');
  return v as Sumber;
}

export function checkModel(v: unknown, file = 'model.json'): Model {
  need(isObject(v), file, 'must be an object');
  const m = v as Record<string, unknown>;
  need(typeof m.model === 'string' && m.model.startsWith('claude-'), file, 'model must be a Claude model id');
  need(Number.isInteger(m.panggilan_maks_sehari) && (m.panggilan_maks_sehari as number) > 0, file, 'panggilan_maks_sehari must be a positive integer');
  return v as Model;
}

export function checkJadual(v: unknown, file = 'jadual.json'): Jadual {
  need(isObject(v), file, 'must be an object');
  const j = v as Record<string, unknown>;
  need(typeof j.zon_waktu === 'string', file, 'zon_waktu must be a time zone');
  need(Array.isArray(j.larian) && j.larian.every((t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)), file, 'larian must be HH:MM times');
  need(Number.isInteger(j.pemeriksa_minit) && (j.pemeriksa_minit as number) > 0, file, 'pemeriksa_minit must be a positive integer');
  need(typeof j.tamat === 'string' && !Number.isNaN(Date.parse(j.tamat)), file, 'tamat must be a date');
  return v as Jadual;
}

export function checkLaman(v: unknown, file: string): Laman {
  need(isObject(v), file, 'must be an object');
  const l = v as Record<string, unknown>;
  need(typeof l.id === 'string' && /^[a-z0-9-]+$/.test(l.id), file, 'id must be a lowercase slug');
  need(typeof l.nama === 'string' && l.nama !== '', file, 'nama must be set');
  need(l.jenis === 'contoh' || l.jenis === JENIS_PAYLOAD3, file, `jenis must be contoh or ${JENIS_PAYLOAD3}`);
  need(typeof l.panggil_model === 'boolean', file, 'panggil_model must be true or false');
  need(isObject(l.slot) && Object.keys(l.slot).length > 0, file, 'slot must name at least one field');
  for (const [name, slot] of Object.entries(l.slot as Record<string, unknown>)) {
    need(isObject(slot) && Number.isInteger(slot.panjang_maks) && (slot.panjang_maks as number) > 0, file, `slot ${name} needs panjang_maks`);
  }
  if (l.pandu !== undefined) {
    const masalah = masalahPandu(l.pandu);
    need(masalah.length === 0, file, masalah.join('; '));
    for (const slot of Object.keys((l.pandu as PanduLaman).medan)) need(slot in (l.slot as object), file, `pandu.medan.${slot} is not a slot`);
  }
  if (l.jenis === JENIS_PAYLOAD3) {
    need(l.pandu !== undefined, file, `${JENIS_PAYLOAD3} needs a pandu block`);
    const masalah = masalahPayload3(l.pandu as PanduLaman);
    need(masalah.length === 0, file, masalah.join('; '));
  }
  return v as Laman;
}

export function checkPeti(v: unknown, file = 'peti.json'): PetiConfig {
  need(isObject(v), file, 'must be an object');
  const p = v as Record<string, unknown>;
  need(Number.isInteger(p.tunggu_ms) && (p.tunggu_ms as number) >= 1000, file, 'tunggu_ms must be a whole number of milliseconds, at least 1000');
  need(Number.isInteger(p.cuba_semula_saat) && (p.cuba_semula_saat as number) > 0, file, 'cuba_semula_saat must be a positive whole number');
  need(typeof p.sdk_modul === 'string' && p.sdk_modul !== '', file, 'sdk_modul must name the Agent Vault SDK package');
  need(typeof p.proxy_url === 'string' && p.proxy_url.startsWith('wss://'), file, 'proxy_url must be a wss:// URL');
  need(isObject(p.hidup_contoh) && Object.values(p.hidup_contoh).length > 0 && Object.values(p.hidup_contoh).every((t) => typeof t === 'string' && t.includes('{masa}')), file, 'hidup_contoh must map each language to a notice with {masa}');
  return v as PetiConfig;
}

export function loadPeti(root = REPO_ROOT): PetiConfig {
  return checkPeti(readJson('peti.json', root));
}

export function loadRantaian(root = REPO_ROOT): Rantaian {
  return checkRantaian(readJson('rantaian.json', root));
}

export function loadKad(root = REPO_ROOT): Kad {
  return checkKad(readJson('ejen.json', root));
}

export function loadBajet(root = REPO_ROOT): Bajet {
  return checkBajet(readJson('bajet.json', root));
}

export function loadSumber(root = REPO_ROOT): Sumber {
  return checkSumber(readJson('sumber.json', root));
}

export function loadModel(root = REPO_ROOT): Model {
  return checkModel(readJson('model.json', root));
}

export function loadJadual(root = REPO_ROOT): Jadual {
  return checkJadual(readJson('jadual.json', root));
}

export function loadLaman(id: string, root = REPO_ROOT): Laman {
  need(/^[a-z0-9-]+$/.test(id), `laman/${id}.json`, 'site id must be a lowercase slug');
  const laman = checkLaman(readJson(`laman/${id}.json`, root), `laman/${id}.json`);
  need(laman.id === id, `laman/${id}.json`, 'id must match the file name');
  return laman;
}

/** PRD §0.3: no mainnet transaction may leave before the attribution tag is in config/rantaian.json. */
export function mayTransact(r: Pick<Rantaian, 'kod_atribusi'>): boolean {
  return typeof r.kod_atribusi === 'string' && r.kod_atribusi.trim() !== '';
}
