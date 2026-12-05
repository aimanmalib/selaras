// config/cuba.json: the "Try it" run on /cuba (PRD 5.6 with red-team R4). Which site and slot it writes, which vault
// driver it uses (the fake until the Agent Vault account is connected; switched here or with SELARAS_CUBA_PEMANDU),
// how often the page polls, the per-visitor limit and the daily budget for a fresh paid read.
import { REPO_ROOT, readJson } from '../config.js';

export const PEMANDU_CUBA = ['palsu', 'agentvault'] as const;
export type PemanduCuba = (typeof PEMANDU_CUBA)[number];

export interface CubaConfig {
  laman: string;
  slot: string;
  pemandu: PemanduCuba;
  tinjau_saat: number;
  had_masa_saat: number;
  had_kadar: { cubaan: number; minit: number };
  serentak_maks: number;
  simpan_kerja: number;
  simpan_minit: number;
  /** USD a day the try-it runs may spend on fresh paid reads. 0 = always show the last paid read instead. */
  bajet_baca_sehari: number;
}

const bulat = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

function need(ok: boolean, what: string): void {
  if (!ok) throw new Error(`config/cuba.json: ${what}`);
}

export function checkCuba(v: unknown): CubaConfig {
  need(typeof v === 'object' && v !== null && !Array.isArray(v), 'must be an object');
  const c = v as Record<string, unknown>;
  need(typeof c.laman === 'string' && /^[a-z0-9-]+$/.test(c.laman), 'laman must be a site id');
  need(typeof c.slot === 'string' && c.slot.length > 0, 'slot must be text');
  need((PEMANDU_CUBA as readonly unknown[]).includes(c.pemandu), `pemandu must be one of ${PEMANDU_CUBA.join(', ')}`);
  need(bulat(c.tinjau_saat) && bulat(c.had_masa_saat) && bulat(c.serentak_maks) && bulat(c.simpan_kerja) && bulat(c.simpan_minit), 'times and counts must be positive whole numbers');
  // Every request returns at once and the run itself stops before Cloudflare's 100 s limit would matter (R4 a).
  need((c.had_masa_saat as number) <= 60, 'had_masa_saat must be 60 or less');
  const h = c.had_kadar as Record<string, unknown> | undefined;
  need(typeof h === 'object' && h !== null && bulat(h.cubaan) && bulat(h.minit), 'had_kadar needs cubaan and minit');
  need(typeof c.bajet_baca_sehari === 'number' && c.bajet_baca_sehari >= 0, 'bajet_baca_sehari must be 0 or more');
  return v as CubaConfig;
}

/** The env value wins over the file so the switch to the real vault needs no code change and no rebuild. */
export function loadCuba(root = REPO_ROOT, env: NodeJS.ProcessEnv = process.env): CubaConfig {
  const c = checkCuba(readJson('cuba.json', root));
  const ganti = env.SELARAS_CUBA_PEMANDU;
  if (ganti === undefined || ganti === '') return c;
  need((PEMANDU_CUBA as readonly string[]).includes(ganti), `SELARAS_CUBA_PEMANDU must be one of ${PEMANDU_CUBA.join(', ')}`);
  return { ...c, pemandu: ganti as PemanduCuba };
}
