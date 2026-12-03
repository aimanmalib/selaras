// Which wallet pays (PRD K10 `av-dahulu`) and the code's own budget guard (PRD 5.1 step 1–2).
// Wallet A's card limits are Agent Vault's to enforce: the guard never refuses a wallet A payment for being over a
// card limit, so a `ditolak-had` line can only ever come from Agent Vault itself (R5, PRAHANTAR: no invented proof).
import type { Bajet } from '../config.js';
import type { Dompet } from '../bayar/hasil.js';

export interface BarisBayar {
  jenis: string;
  masa: string;
  dompet?: string;
  jumlah?: string | number | null;
}

export interface KeadaanPilih {
  /** `contoh` = the sample site, which is always paid by wallet B (K10). */
  jenisLaman: 'contoh' | 'sebenar';
  /** An Agent Vault API key and wallet handle are present. */
  avSedia: boolean;
  lejar: readonly BarisBayar[];
  kini: Date;
}

/** Wallet A payments inside the rolling quota window. */
export function bayaranAdalamTempoh(lejar: readonly BarisBayar[], kini: Date, hari: number): number {
  const mula = kini.getTime() - hari * 86_400_000;
  return lejar.filter((b) => b.jenis === 'bayar' && b.dompet === 'A' && Date.parse(b.masa) > mula && Date.parse(b.masa) <= kini.getTime()).length;
}

export function pilihDompet(bajet: Bajet, k: KeadaanPilih): Dompet {
  if (k.jenisLaman === 'contoh' || !k.avSedia) return 'B';
  const { bayaran, hari_berguling: hari } = bajet.kuota_dompet_a;
  return bayaranAdalamTempoh(k.lejar, k.kini, hari) < bayaran ? 'A' : 'B';
}

/** Wallet B spend on the UTC day of `kini`, in USD. */
export function belanjaBHariIni(lejar: readonly BarisBayar[], kini: Date): number {
  const hari = kini.toISOString().slice(0, 10);
  let jumlah = 0;
  for (const b of lejar) {
    if (b.jenis !== 'bayar' || b.dompet !== 'B' || !b.masa.startsWith(hari)) continue;
    const n = Number(b.jumlah);
    if (Number.isFinite(n)) jumlah += n;
  }
  return Math.round(jumlah * 1e6) / 1e6;
}

export type Keputusan = { ok: true } | { ok: false; jenis: 'harga-berubah' | 'ditolak-bajet'; sebab: string };

export function semakBajet(bajet: Bajet, dompet: Dompet, harga: number, hargaMaks: number, lejar: readonly BarisBayar[], kini: Date): Keputusan {
  if (!(harga > 0)) return { ok: false, jenis: 'harga-berubah', sebab: 'the route quoted no price' };
  if (harga > hargaMaks) return { ok: false, jenis: 'harga-berubah', sebab: `price ${harga} is above the configured ${hargaMaks}` };
  if (dompet === 'B') {
    const sudah = belanjaBHariIni(lejar, kini);
    const had = bajet.dompet_b.had_harian;
    if (Math.round((sudah + harga) * 1e6) > Math.round(had * 1e6)) {
      return { ok: false, jenis: 'ditolak-bajet', sebab: `wallet B spent ${sudah} today; ${harga} more passes the daily ${had}` };
    }
  }
  return { ok: true };
}
