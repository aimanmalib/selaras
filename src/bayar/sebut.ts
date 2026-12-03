// Reads a 402 quote (the free, unpaid answer of a buy route) into the price Selaras compares with its cap.
// Shape measured with `buy quote --json --sandbox` on 2 Dec 2026 (test/fixtures/buy/quote-402.json).

export class SebutError extends Error {
  override name = 'SebutError';
}

export interface SebutHarga {
  /** Price in USD, from the atomic amount (stablecoins with 6 decimals). */
  harga: number;
  atomik: string;
  rangkaian: string;
  aset: string;
  token: string;
  penerima: string;
  sumber: string | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** USD from an atomic amount of a 6-decimal stablecoin, without float drift (5000 → 0.005). */
export function usdDariAtomik(atomik: string, perpuluhan = 6): number {
  if (!/^\d+$/.test(atomik)) throw new SebutError(`atomic amount ${JSON.stringify(atomik)} is not a whole number`);
  const pad = atomik.padStart(perpuluhan + 1, '0');
  return Number(`${pad.slice(0, -perpuluhan)}.${pad.slice(-perpuluhan)}`);
}

/**
 * The offer on `rangkaian` (`celo` or `celo-sepolia`), preferring `tokenPilihan` by name when the route
 * offers it. Throws when the envelope is not a 402 quote or has no offer on that network.
 */
export function bacaSebut(v: unknown, rangkaian: string, tokenPilihan?: string): SebutHarga {
  if (!isObj(v) || !Array.isArray(v.accepts)) throw new SebutError('not an x402 quote: no accepts list');
  const tawaran = v.accepts.filter((a): a is Obj => isObj(a) && a.network === rangkaian && a.scheme === 'exact');
  if (tawaran.length === 0) throw new SebutError(`no exact offer on ${rangkaian}`);
  const namaToken = (a: Obj): string => (isObj(a.extra) && typeof a.extra.name === 'string' ? a.extra.name : '');
  const sepadan = (a: Obj): boolean => {
    if (!tokenPilihan) return false;
    const n = namaToken(a).toUpperCase();
    return tokenPilihan === 'USDT' ? n === 'TETHER USD' : n === tokenPilihan;
  };
  const pilih = tawaran.find(sepadan) ?? tawaran[0];
  if (!pilih) throw new SebutError(`no exact offer on ${rangkaian}`);
  const { maxAmountRequired: atomik, asset, payTo } = pilih;
  if (typeof atomik !== 'string' || typeof asset !== 'string' || typeof payTo !== 'string') {
    throw new SebutError('offer lacks amount, asset or payTo');
  }
  const gateway = isObj(pilih.extra) && isObj(pilih.extra.gateway) ? pilih.extra.gateway : {};
  return {
    harga: usdDariAtomik(atomik),
    atomik,
    rangkaian,
    aset: asset,
    token: namaToken(pilih),
    penerima: payTo,
    sumber: typeof gateway.capability === 'string' ? gateway.capability : null,
  };
}
