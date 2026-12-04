// Owner approval (PRD 5.7, K7): a 32-byte random token, stored only as its SHA-256 hash, single use, expires after the
// configured hours. The owner may edit the BM and EN text (up to the configured length) before approving.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export type StatusKelulusan = 'menunggu' | 'lulus' | 'ditolak' | 'dilaksana';

export interface Kerja {
  id: string;
  laman: string;
  slot: string;
  teks: { ms: string; en: string };
  /** Where the proposal came from: a post id or an owner note id. Never the caption. */
  sumber: string;
}

export interface RekodKelulusan {
  cincang: string;
  kerja: Kerja;
  status: StatusKelulusan;
  dicipta: string;
  tamat: string;
}

export type KodKelulusan = 'tiada' | 'sudah_diguna' | 'luput' | 'teks_terlalu_panjang' | 'teks_kosong';

export class RalatKelulusan extends Error {
  override name = 'RalatKelulusan';
  constructor(readonly kod: KodKelulusan) {
    super(kod);
  }
}

export const cincangToken = (token: string): string => createHash('sha256').update(token, 'utf8').digest('hex');

export class StorKelulusan {
  constructor(private readonly fail: string) {}

  semua(): RekodKelulusan[] {
    return existsSync(this.fail) ? (JSON.parse(readFileSync(this.fail, 'utf8')) as RekodKelulusan[]) : [];
  }

  simpan(r: RekodKelulusan[]): void {
    mkdirSync(path.dirname(this.fail), { recursive: true });
    const sementara = `${this.fail}.${process.pid}.tmp`;
    writeFileSync(sementara, `${JSON.stringify(r, null, 2)}\n`, { mode: 0o600 });
    renameSync(sementara, this.fail);
  }
}

/** Create a pending approval. The raw token is returned once (for the link) and never stored. */
export function ciptaKelulusan(stor: StorKelulusan, kerja: Kerja, kini: Date, tamatJam: number): { token: string; rekod: RekodKelulusan } {
  const token = randomBytes(32).toString('base64url');
  const rekod: RekodKelulusan = {
    cincang: cincangToken(token),
    kerja,
    status: 'menunggu',
    dicipta: kini.toISOString(),
    tamat: new Date(kini.getTime() + tamatJam * 3_600_000).toISOString(),
  };
  stor.simpan([...stor.semua(), rekod]);
  return { token, rekod };
}

/** Look up a token without using it (for the approval page). */
export function cariKelulusan(stor: StorKelulusan, token: string, kini: Date): RekodKelulusan {
  const r = stor.semua().find((x) => x.cincang === cincangToken(token));
  if (!r) throw new RalatKelulusan('tiada');
  if (r.status !== 'menunggu') throw new RalatKelulusan('sudah_diguna');
  if (Date.parse(r.tamat) <= kini.getTime()) throw new RalatKelulusan('luput');
  return r;
}

/** Approve (with optional edits) or refuse. A token works once. Returns the job as approved. */
export function putuskan(stor: StorKelulusan, token: string, lulus: boolean, kini: Date, panjangMaks: number, suntingan?: { ms: string; en: string }): Kerja {
  const r = cariKelulusan(stor, token, kini);
  if (lulus && suntingan) {
    const teks = { ms: suntingan.ms.trim(), en: suntingan.en.trim() };
    if ([teks.ms, teks.en].some((s) => [...s].length > panjangMaks)) throw new RalatKelulusan('teks_terlalu_panjang');
    if (teks.ms === '' && teks.en !== '') throw new RalatKelulusan('teks_kosong');
    r.kerja.teks = teks;
  }
  const semua = stor.semua().map((x) => (x.cincang === r.cincang ? { ...r, status: (lulus ? 'lulus' : 'ditolak') as StatusKelulusan } : x));
  stor.simpan(semua);
  return r.kerja;
}

/** Approved jobs not yet carried out (a run picks these up). */
export function lulusBelumDilaksana(stor: StorKelulusan, laman: string): Kerja[] {
  return stor.semua().filter((r) => r.status === 'lulus' && r.kerja.laman === laman).map((r) => r.kerja);
}

export function tandaDilaksana(stor: StorKelulusan, idKerja: string): void {
  stor.simpan(stor.semua().map((r) => (r.kerja.id === idKerja && r.status === 'lulus' ? { ...r, status: 'dilaksana' as StatusKelulusan } : r)));
}
