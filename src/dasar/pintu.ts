// Exit doors (PRD K24): code that writes to a non-sample site or pays acts for the owner. Two guards:
// 1. the owner's stop switch (PERANAN_HENTI marker) checked right before the outside action;
// 2. an intent with a deterministic key (NIAT_KELUAR) written to disk before the outside call. An intent left
//    "sending" by a crash is reconciled by asking the outside system first; it is never resent blind.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const KOD_HENTI = 5;

export class Dihentikan extends Error {
  override name = 'Dihentikan';
  readonly kod = KOD_HENTI;
  constructor(readonly pintu: string) {
    super(`${pintu}: stopped by the owner (henti); no outside action until it is lifted`);
  }
}

/** Throws Dihentikan when the stop marker exists. Call it as the last step before the outside action. */
export function pastikanTidakHenti(pintu: string, laluanHenti: string): void {
  if (existsSync(laluanHenti)) throw new Dihentikan(pintu);
}

export type StatusNiat = 'menghantar' | 'selesai' | 'perlu-semakan';
export interface RekodNiat {
  status: StatusNiat;
  pintu: string;
  masa: string;
  /** What the outside should show once the action happened (e.g. hash of the expected site value). */
  jangka?: string;
}

export class StorNiat {
  constructor(private readonly fail: string) {}

  baca(): Record<string, RekodNiat> {
    if (!existsSync(this.fail)) return {};
    return JSON.parse(readFileSync(this.fail, 'utf8')) as Record<string, RekodNiat>;
  }

  /** Atomic write: a crash leaves the old file or the new one, never half of one. */
  simpan(semua: Record<string, RekodNiat>): void {
    mkdirSync(path.dirname(this.fail), { recursive: true });
    const sementara = `${this.fail}.${process.pid}.tmp`;
    writeFileSync(sementara, `${JSON.stringify(semua, null, 2)}\n`, { mode: 0o600 });
    renameSync(sementara, this.fail);
  }
}

export interface Tindakan {
  pintu: string;
  kunci: string;
  laluanHenti: string;
  hantar: () => Promise<void>;
  /** Ask the outside system whether the action already happened (public API value, payment replay). */
  sudahKeluar: () => Promise<boolean>;
  jangka?: string;
  kini?: () => Date;
}

/** Run an outside action at most once per key. Returns the final status of that key. */
export async function laksanaSekali(stor: StorNiat, t: Tindakan): Promise<StatusNiat> {
  const kini = t.kini ?? (() => new Date());
  const semua = stor.baca();
  const ada = semua[t.kunci];
  if (ada?.status === 'menghantar') {
    // A crash or timeout after the intent: outcome unknown. Reconcile, do not resend.
    ada.status = (await t.sudahKeluar()) ? 'selesai' : 'perlu-semakan';
    stor.simpan(semua);
    return ada.status;
  }
  if (ada) return ada.status;
  pastikanTidakHenti(t.pintu, t.laluanHenti);
  // NIAT_KELUAR — intent with a deterministic key on disk BEFORE the outside call (~/peranan/docs/PINTU-KELUAR.md rule 8)
  semua[t.kunci] = { status: 'menghantar', pintu: t.pintu, masa: kini().toISOString(), ...(t.jangka ? { jangka: t.jangka } : {}) };
  stor.simpan(semua);
  await t.hantar();
  semua[t.kunci] = { ...semua[t.kunci], status: 'selesai', masa: kini().toISOString() } as RekodNiat;
  stor.simpan(semua);
  return 'selesai';
}

/** Reconcile every intent still marked "sending" (left by a crash). Returns the keys and their new status. */
export async function damaiTertunggak(stor: StorNiat, sudahKeluar: (kunci: string, r: RekodNiat) => Promise<boolean>): Promise<{ kunci: string; status: StatusNiat }[]> {
  const semua = stor.baca();
  const out: { kunci: string; status: StatusNiat }[] = [];
  for (const [kunci, r] of Object.entries(semua)) {
    if (r.status !== 'menghantar') continue;
    r.status = (await sudahKeluar(kunci, r)) ? 'selesai' : 'perlu-semakan';
    out.push({ kunci, status: r.status });
  }
  if (out.length > 0) stor.simpan(semua);
  return out;
}
