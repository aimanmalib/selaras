// config/identiti.json: the Self Agent ID gate on POST /api/agen/semak (PELAN decision 12, ADR 0012).
import { readJson, ConfigError, REPO_ROOT } from '../config.js';

export interface Identiti {
  /** false = the endpoint answers 404 and no verifier is built. */
  hidup: boolean;
  rangkaian: 'mainnet' | 'testnet';
  umur_min: number;
  ofac: boolean;
  /** Agents one human may register before the verifier refuses them. Must be ≥ 2: 1 refuses a person's second agent, 0 turns the nullifier into 0n. */
  sybil_had: number;
  kuota_sehari_per_manusia: number;
  /** Where the registered agent key lives (outside the repo); used by `npm run agen:tanya -- --kunci`. */
  laluan_kunci_ejen: string;
  fail_kuota: string;
  laman_dibenar: string[];
}

export function checkIdentiti(v: unknown, file = 'identiti.json'): Identiti {
  const o = v as Partial<Identiti> | null;
  const salah = (m: string): never => {
    throw new ConfigError(`${file}: ${m}`);
  };
  if (typeof o !== 'object' || o === null) return salah('not an object');
  if (typeof o.hidup !== 'boolean') salah('hidup must be true or false');
  if (o.rangkaian !== 'mainnet' && o.rangkaian !== 'testnet') salah('rangkaian must be mainnet or testnet');
  if (!Number.isInteger(o.umur_min) || (o.umur_min ?? 0) < 18) salah('umur_min must be an integer ≥ 18');
  if (typeof o.ofac !== 'boolean') salah('ofac must be true or false');
  if (!Number.isInteger(o.sybil_had) || (o.sybil_had ?? 0) < 2) salah('sybil_had must be an integer ≥ 2 (1 refuses a second agent, 0 zeroes the nullifier)');
  if (!Number.isInteger(o.kuota_sehari_per_manusia) || (o.kuota_sehari_per_manusia ?? 0) < 1) salah('kuota_sehari_per_manusia must be a positive integer');
  if (typeof o.laluan_kunci_ejen !== 'string' || !o.laluan_kunci_ejen.startsWith('~/')) salah('laluan_kunci_ejen must be a path outside the repo (~/…)');
  if (typeof o.fail_kuota !== 'string' || o.fail_kuota === '') salah('fail_kuota is required');
  if (!Array.isArray(o.laman_dibenar) || o.laman_dibenar.length === 0 || !o.laman_dibenar.every((x) => typeof x === 'string')) salah('laman_dibenar must list site ids');
  return o as Identiti;
}

export function loadIdentiti(root = REPO_ROOT): Identiti {
  return checkIdentiti(readJson('identiti.json', root));
}
