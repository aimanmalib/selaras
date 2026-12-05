// Shape of the "pandu" block in config/laman/<id>.json: where the admin lives and which selectors the adapter uses.
// Selectors are fixed in config, not code, so a dry run that finds a wrong one is fixed by editing the file (PRD §5.4).
import { sebabPemilihDitolak } from '../peti/aturan.js';

export interface MedanBahasa {
  laluan: string;
  pemilih: string;
}

export interface PanduLaman {
  asas: string;
  log_masuk: { laluan: string; emel: string; /** Selector of the password field (named "kunci" so no config key looks like a stored password). */ kunci: string; hantar: string };
  tanda_masuk: string;
  tab: string | null;
  medan: Record<string, Record<string, MedanBahasa>>;
  simpan: string;
  tanda_berjaya: string;
  api_awam: string;
  /** Public API path per language (sites that answer one locale per call, e.g. Payload globals). */
  api_bahasa?: Record<string, string>;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const laluanOk = (v: unknown): v is string => typeof v === 'string' && /^\/[\w\-/?=&.]*$/.test(v);
const pemilihOk = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** Returns a list of problems; empty when the block is usable. Selectors used after login must pass the blind rules. */
export function masalahPandu(v: unknown): string[] {
  const out: string[] = [];
  if (!isObject(v)) return ['pandu must be an object'];
  if (typeof v.asas !== 'string' || !v.asas.startsWith('https://')) out.push('pandu.asas must be an https URL');
  const lm = v.log_masuk;
  if (!isObject(lm) || !laluanOk(lm.laluan) || !pemilihOk(lm.emel) || !pemilihOk(lm.kunci) || !pemilihOk(lm.hantar)) {
    out.push('pandu.log_masuk needs laluan, emel, kunci and hantar');
  }
  const selepasMasuk: unknown[] = [v.tanda_masuk, v.simpan, v.tanda_berjaya];
  if (v.tab !== null) selepasMasuk.push(v.tab);
  if (!selepasMasuk.every(pemilihOk)) out.push('pandu needs tanda_masuk, tab (or null), simpan and tanda_berjaya selectors');
  if (!laluanOk(v.api_awam)) out.push('pandu.api_awam must be a path');
  if (v.api_bahasa !== undefined && (!isObject(v.api_bahasa) || !Object.values(v.api_bahasa).every(laluanOk))) out.push('pandu.api_bahasa must map each language to a path');
  if (!isObject(v.medan) || Object.keys(v.medan).length === 0) {
    out.push('pandu.medan must name at least one slot');
  } else {
    for (const [slot, bahasa] of Object.entries(v.medan)) {
      if (!isObject(bahasa) || Object.keys(bahasa).length === 0) {
        out.push(`pandu.medan.${slot} must list languages`);
        continue;
      }
      for (const [kod, m] of Object.entries(bahasa)) {
        if (!isObject(m) || !laluanOk(m.laluan) || !pemilihOk(m.pemilih)) out.push(`pandu.medan.${slot}.${kod} needs laluan and pemilih`);
        else selepasMasuk.push(m.pemilih);
      }
    }
  }
  for (const s of selepasMasuk) {
    if (typeof s === 'string' && sebabPemilihDitolak(s) !== null) out.push(`selector "${s}" would be refused once the session is blind`);
  }
  return out;
}
