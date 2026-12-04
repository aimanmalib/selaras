// `selaras larian --semua` (PRD K23): the scheduled run over every site in config/laman/. A site only runs when its
// outside pieces are in place: a vault session to write with (P5) and a way to pay for the read (wallet A through
// Agent Vault, or wallet B with the chain attribution tag set). Until then the run says what it is waiting for and
// changes nothing; the ledger stays a record of what the agent did, not of setup still missing (decision 0011).
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadLaman, loadRantaian, mayTransact, type Laman } from '../config.js';
import { avDariEnv } from '../bayar/hos.js';
import { KOD_HENTI } from '../dasar/pintu.js';
import { larian, type Bergantung } from './larian.js';
import { laluanHenti, loadSaluran } from './saluran-config.js';

export type Perlu = 'peti' | 'bayar';

export interface HasilLaman {
  laman: string;
  rc: number;
  /** What the site still waits for; empty when the run went ahead. */
  perlu: Perlu[];
  jenis: string[];
}

export interface AlatJalan {
  env: NodeJS.ProcessEnv;
  kini: () => Date;
  /**
   * Builds the run's dependencies for one site once a vault backend exists (P5 supplies it). Absent = no vault
   * session can be opened on this host yet, so no site can be written to.
   */
  bina?: (laman: Laman) => Bergantung;
}

/** Site ids from config/laman/*.json, sorted so runs are in a fixed order. */
export function senaraiLaman(root = REPO_ROOT): string[] {
  const dir = path.join(root, 'config', 'laman');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -'.json'.length))
    .sort();
}

/** What is missing before a run may act. Payment: wallet A credentials, or wallet B (buy CLI) with the tag set. */
export function prasyarat(alat: Pick<AlatJalan, 'env' | 'bina'>, root = REPO_ROOT): Perlu[] {
  const perlu: Perlu[] = [];
  if (!alat.bina) perlu.push('peti');
  const b = Boolean(alat.env.SELARAS_BUY_BIN) && mayTransact(loadRantaian(root));
  if (!avDariEnv(alat.env) && !b) perlu.push('bayar');
  return perlu;
}

export async function jalanSemua(alat: AlatJalan, root = REPO_ROOT): Promise<{ rc: number; laman: HasilLaman[] }> {
  const henti = laluanHenti(loadSaluran(root), alat.env);
  const id = `jadual-${alat.kini().toISOString()}`;
  const keluar: HasilLaman[] = [];
  for (const lamanId of senaraiLaman(root)) {
    // The owner's stop switch wins over everything, including the "waiting" report.
    if (existsSync(henti)) {
      keluar.push({ laman: lamanId, rc: KOD_HENTI, perlu: [], jenis: ['ditahan'] });
      continue;
    }
    const laman = loadLaman(lamanId, root);
    const perlu = prasyarat(alat, root);
    if (perlu.length > 0 || !alat.bina) {
      keluar.push({ laman: lamanId, rc: 0, perlu, jenis: [] });
      continue;
    }
    const h = await larian(alat.bina(laman), id);
    keluar.push({ laman: lamanId, rc: h.rc, perlu: [], jenis: h.jenis });
  }
  const rc = keluar.reduce((m, h) => (h.rc === KOD_HENTI || m === KOD_HENTI ? KOD_HENTI : Math.max(m, h.rc)), 0);
  return { rc, laman: keluar };
}
