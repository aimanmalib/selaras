// Values for the run pipeline (approval window, extractor limits, note reading, state files) from config/saluran.json.
import { homedir } from 'node:os';
import path from 'node:path';
import { ConfigError, REPO_ROOT, readJson } from '../config.js';

export interface Saluran {
  kelulusan: { tamat_jam: number; panjang_maks: number; url_asas: string };
  ekstrak: { hari_depan_maks: number; sebab_maks: number; token_maks: number };
  nota: { env: string; sejak: string; awalan: string };
  keadaan: { notis: string; niat: string; kelulusan: string; panggilan_model: string; nota_diproses: string };
  henti_lalai: string;
}

const F = 'saluran.json';
const need = (ok: boolean, what: string): void => {
  if (!ok) throw new ConfigError(`config/${F}: ${what}`);
};
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const bulat = (v: unknown): boolean => Number.isInteger(v) && (v as number) > 0;

export function checkSaluran(v: unknown): Saluran {
  need(obj(v), 'must be an object');
  const s = v as Record<string, unknown>;
  const k = s.kelulusan;
  need(obj(k) && bulat(k.tamat_jam) && bulat(k.panjang_maks) && typeof k.url_asas === 'string' && k.url_asas.startsWith('https://') && k.url_asas.endsWith('/'), 'kelulusan needs tamat_jam, panjang_maks and an https url_asas ending in /');
  const e = s.ekstrak;
  need(obj(e) && bulat(e.hari_depan_maks) && bulat(e.sebab_maks) && bulat(e.token_maks), 'ekstrak needs hari_depan_maks, sebab_maks and token_maks');
  const n = s.nota;
  need(obj(n) && typeof n.env === 'string' && typeof n.sejak === 'string' && !Number.isNaN(Date.parse(n.sejak)) && typeof n.awalan === 'string' && n.awalan.endsWith(' '), 'nota needs env, a sejak time and an awalan ending in a space');
  const st = s.keadaan;
  need(obj(st) && ['notis', 'niat', 'kelulusan', 'panggilan_model', 'nota_diproses'].every((x) => typeof st[x] === 'string' && (st[x] as string).startsWith('state/')), 'keadaan paths must live under state/');
  need(typeof s.henti_lalai === 'string' && s.henti_lalai !== '', 'henti_lalai must be a path');
  return v as Saluran;
}

export function loadSaluran(root = REPO_ROOT): Saluran {
  return checkSaluran(readJson(F, root));
}

/** A state path from config, resolved under the repo (or another root, in tests). */
export function laluanKeadaan(s: Saluran, kunci: keyof Saluran['keadaan'], root = REPO_ROOT): string {
  return path.join(root, s.keadaan[kunci]);
}

/** The owner's stop marker: PERANAN_HENTI when set, else the configured default (a leading ~ is the home folder). */
export function laluanHenti(s: Saluran, env: NodeJS.ProcessEnv = process.env): string {
  const v = env.PERANAN_HENTI ?? s.henti_lalai;
  return v.startsWith('~/') ? path.join(homedir(), v.slice(2)) : v;
}
