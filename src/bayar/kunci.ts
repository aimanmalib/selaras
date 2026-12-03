// Deterministic idempotency keys (PRD 5.1 step 2, K18): baca-<site>-<source>-<YYYYMMDD>-<run number of that day>.
// Agent Vault accepts 8 to 64 letters, digits, '-' or '_'; the same key never pays twice, so a rerun after a crash
// reuses the key and cannot double-pay.
import { createHash } from 'node:crypto';

export const KUNCI_SAH = /^[A-Za-z0-9_-]{8,64}$/;

const bersih = (s: string): string => s.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

export function tarikhKunci(masa: Date): string {
  return masa.toISOString().slice(0, 10).replace(/-/g, '');
}

/**
 * Long source ids (the buy capability names run past 60 characters) are cut and given a 6-character hash of the
 * full id, so two sources never share a key.
 */
export function kunciBaca(laman: string, sumber: string, masa: Date, larianHari: number): string {
  if (!Number.isInteger(larianHari) || larianHari < 1) throw new Error('run number must be a whole number from 1');
  const kepala = `baca-${bersih(laman)}-`;
  const ekor = `-${tarikhKunci(masa)}-${larianHari}`;
  let s = bersih(sumber);
  const ruang = 64 - kepala.length - ekor.length;
  if (s.length > ruang) {
    const cincang = createHash('sha256').update(sumber).digest('hex').slice(0, 6);
    s = `${s.slice(0, Math.max(0, ruang - 7)).replace(/-$/, '')}_${cincang}`;
  }
  const kunci = `${kepala}${s}${ekor}`;
  if (!KUNCI_SAH.test(kunci)) throw new Error(`idempotency key ${kunci} is not 8 to 64 safe characters`);
  return kunci;
}
