// Password hashing (scrypt) and session tokens for the demo shop admin.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, type ScryptOptions } from 'node:crypto';

const N = 16384;
const PANJANG = 32;

function scrypt(kata: string, garam: Buffer, opt: ScryptOptions): Promise<Buffer> {
  return new Promise((ok, gagal) => scryptCb(kata, garam, PANJANG, opt, (e, k) => (e ? gagal(e) : ok(k))));
}

/** Format: scrypt$N$r$p$salt-b64$hash-b64 */
export async function cincangKata(kata: string): Promise<string> {
  const garam = randomBytes(16);
  const k = await scrypt(kata, garam, { N, r: 8, p: 1 });
  return ['scrypt', N, 8, 1, garam.toString('base64'), k.toString('base64')].join('$');
}

export async function sahkanKata(kata: string, simpan: string): Promise<boolean> {
  const [jenis, n, r, p, g, h] = simpan.split('$');
  if (jenis !== 'scrypt' || !g || !h) return false;
  const jangka = Buffer.from(h, 'base64');
  const k = await scrypt(kata, Buffer.from(g, 'base64'), { N: Number(n), r: Number(r), p: Number(p) });
  return k.length === jangka.length && timingSafeEqual(k, jangka);
}

export function tokenRawak(bait = 32): string {
  return randomBytes(bait).toString('base64url');
}

export function cincangToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
