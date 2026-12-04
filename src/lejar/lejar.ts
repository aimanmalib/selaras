// Append-only JSONL ledger (PRD 5.5): one file per UTC day under the configured folder. Every line passes a
// filter first: no vault token, API key, cookie or bearer value may be written, by field name or by value.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

export const JENIS_BARIS = [
  'larian', 'bayar', 'pos', 'cadangan', 'kelulusan', 'ubah', 'sah', 'resit', 'ditahan', 'ditolak-bajet', 'ditolak-had',
  'menunggu-pemilik', 'harga-berubah', 'tiada-tindakan', 'sudah-selaras', 'ralat', 'ejen-luar',
] as const;
export type JenisBaris = (typeof JENIS_BARIS)[number];

export interface Baris {
  masa: string;
  id: string;
  larian: string;
  laman: string;
  jenis: JenisBaris;
  [medan: string]: unknown;
}

export class LejarError extends Error {
  override name = 'LejarError';
}

/** Field names that may never appear in a line, at any depth. `token` alone is the currency name and is allowed. */
const MEDAN_LARANG = /^(authorization|cookie|kuki|set-cookie|bearer|api[_-]?key|kunci[_-]?api|private[_-]?key|kunci[_-]?peribadi|secret|rahsia|password|kata[_-]?laluan|token[_-]?(peti|vault|sesi|api)|vault[_-]?token)$/i;
const NILAI_LARANG = /(^|\s)Bearer\s+\S|sk-ant-/;

function periksa(v: unknown, rahsia: readonly string[], di: string): void {
  if (typeof v === 'string') {
    if (NILAI_LARANG.test(v)) throw new LejarError(`${di} looks like a credential`);
    for (const r of rahsia) if (r.length >= 8 && v.includes(r)) throw new LejarError(`${di} holds a secret value`);
    return;
  }
  if (Array.isArray(v)) {
    v.forEach((x, i) => periksa(x, rahsia, `${di}[${i}]`));
    return;
  }
  if (typeof v === 'object' && v !== null) {
    for (const [k, x] of Object.entries(v)) {
      if (MEDAN_LARANG.test(k)) throw new LejarError(`${di}.${k} is a field the ledger never stores`);
      periksa(x, rahsia, `${di}.${k}`);
    }
  }
}

/** Throws LejarError (naming the field, never the value) when a line would leak a credential. */
export function tapis(baris: Baris, rahsia: readonly string[] = []): Baris {
  if (!JENIS_BARIS.includes(baris.jenis)) throw new LejarError(`unknown line type ${String(baris.jenis)}`);
  periksa(baris, rahsia, 'line');
  return baris;
}

export function baris(jenis: JenisBaris, larian: string, laman: string, medan: Record<string, unknown>, kini = new Date()): Baris {
  return { ...medan, masa: kini.toISOString(), id: randomUUID(), larian, laman, jenis };
}

export function tambah(folder: string, b: Baris, rahsia: readonly string[] = []): void {
  tapis(b, rahsia);
  mkdirSync(folder, { recursive: true });
  appendFileSync(path.join(folder, `${b.masa.slice(0, 10)}.jsonl`), `${JSON.stringify(b)}\n`, { mode: 0o600 });
}

/** Every line, oldest file first. A torn last line (crash mid-write) is skipped, not fatal. */
export function baca(folder: string): Baris[] {
  if (!existsSync(folder)) return [];
  const keluar: Baris[] = [];
  for (const f of readdirSync(folder).filter((n) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(n)).sort()) {
    for (const l of readFileSync(path.join(folder, f), 'utf8').split('\n')) {
      if (!l.trim()) continue;
      try {
        keluar.push(JSON.parse(l) as Baris);
      } catch {
        // torn line
      }
    }
  }
  return keluar;
}

/** Secret values from the environment that the filter must never see written. */
export function rahsiaEnv(env: NodeJS.ProcessEnv, nama: readonly string[]): string[] {
  return nama.map((n) => env[n]).filter((v): v is string => typeof v === 'string' && v.length >= 8);
}
