// Chain receipts for verified work (PRD K31 as amended by REDTEAM R9): a value-0 transaction from the agent wallet to
// itself whose data is keccak256 of the canonical work record (the attribution tag is appended by the client).
// Only for real, verified work on a site that is not the sample site; never for /cuba.
// `dompet` must come from bukaPenandatangan (src/rantaian/tandatangan.ts): guarded, tagged, mainnet only when the caller sets SELARAS_HIDUP to "1".
import { getAddress, keccak256, toBytes, type Hash } from 'viem';
import type { Laman, Rantaian } from '../config.js';
import { RantaianError } from './klien.js';

export interface RekodKerja {
  id: string;
  laman: string;
  slot: string;
  sah: boolean;
  [k: string]: unknown;
}

function susun(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(susun);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, susun((v as Record<string, unknown>)[k])]));
  }
  return v;
}

/** Canonical JSON: keys sorted at every depth, no spaces. Same record → same bytes → same hash. */
export function kanun(rekod: RekodKerja): string {
  return JSON.stringify(susun(rekod));
}

export function cincangKerja(rekod: RekodKerja): Hash {
  return keccak256(toBytes(kanun(rekod)));
}

/** Throws unless this record may get a receipt. */
export function bolehResit(rekod: RekodKerja, laman: Pick<Laman, 'id' | 'jenis'>): void {
  if (laman.jenis === 'contoh' || rekod.laman !== laman.id) {
    throw new RantaianError('resit_contoh', 'receipts are only for real work on a non-sample site');
  }
  if (!rekod.sah) throw new RantaianError('kerja_belum_sah', 'the change was not verified from outside');
}

export interface PenghantarResit {
  sendTransaction(a: { to: `0x${string}`; value: bigint; data: Hash }): Promise<Hash>;
}

export async function hantarResit(
  dompet: PenghantarResit,
  r: Pick<Rantaian, 'dompet_ejen'>,
  rekod: RekodKerja,
  laman: Pick<Laman, 'id' | 'jenis'>,
): Promise<{ hash: Hash; cincang: Hash }> {
  bolehResit(rekod, laman);
  const cincang = cincangKerja(rekod);
  const hash = await dompet.sendTransaction({ to: getAddress(r.dompet_ejen), value: 0n, data: cincang });
  return { hash, cincang };
}
