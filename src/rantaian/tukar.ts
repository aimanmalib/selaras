// CELO → USD₮ swap for the first paid reads (decision 0018), over Uniswap v3 on Celo (config/tukar.json).
// `rancangTukar` only reads: it asks the quoter for every configured fee tier and keeps the best, with a minimum out
// set by the slippage rule. `laksanaTukar` sends approve + exactInputSingle through a wallet that src/rantaian/klien.ts
// built — so the attribution tag and the live switch apply — and is used only by the live run (P4b-b), never by --kering.
import { getAddress, isAddress, parseAbi, parseEther, type Address, type Hash } from 'viem';
import { readJson, REPO_ROOT, type Rantaian } from '../config.js';

export interface Tukar {
  kilang: string;
  penghala: string;
  pemetik: string;
  token_masuk: string;
  jumlah_masuk: string;
  yuran: number[];
  gelincir_bps: number;
}

export function checkTukar(v: unknown): Tukar {
  const t = v as Partial<Tukar> | null;
  const alamat = (x: unknown): boolean => typeof x === 'string' && isAddress(x);
  if (
    !t ||
    ![t.kilang, t.penghala, t.pemetik, t.token_masuk].every(alamat) ||
    typeof t.jumlah_masuk !== 'string' ||
    !/^\d+(\.\d{1,18})?$/.test(t.jumlah_masuk) ||
    !Array.isArray(t.yuran) ||
    t.yuran.length === 0 ||
    !t.yuran.every((f) => [100, 500, 3000, 10000].includes(f)) ||
    !Number.isInteger(t.gelincir_bps) ||
    (t.gelincir_bps as number) < 1 ||
    (t.gelincir_bps as number) > 500
  ) {
    throw new Error('config/tukar.json: needs four addresses, jumlah_masuk as a decimal string, Uniswap fee tiers and gelincir_bps 1..500');
  }
  return t as Tukar;
}

export const loadTukar = (root = REPO_ROOT): Tukar => checkTukar(readJson('tukar.json', root));

export const ABI_PEMETIK = parseAbi([
  'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256,uint160,uint32,uint256)',
]);
export const ABI_PENGHALA = parseAbi([
  'function exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256)',
]);
export const ABI_LULUS = parseAbi(['function approve(address,uint256) returns (bool)']);

/** The quoter is a non-view function that reverts with the answer; viem's simulateContract reads it. */
export interface PembacaPetik {
  simulateContract(a: { address: Address; abi: typeof ABI_PEMETIK; functionName: 'quoteExactInputSingle'; args: readonly [{ tokenIn: Address; tokenOut: Address; amountIn: bigint; fee: number; sqrtPriceLimitX96: bigint }] }): Promise<{ result: readonly [bigint, bigint, number, bigint] }>;
}

export interface RancanganTukar {
  yuran: number;
  masuk: bigint;
  /** Quoted USD₮ out, in token units (6 decimals). */
  keluar: bigint;
  keluarMin: bigint;
  /** Every tier asked, with its quote or the reason it had none. */
  petikan: { yuran: number; keluar: string | null; ralat: string | null }[];
}

export async function rancangTukar(t: Tukar, r: Pick<Rantaian, 'usdt_kontrak'>, klien: PembacaPetik): Promise<RancanganTukar> {
  const masuk = parseEther(t.jumlah_masuk);
  const petikan: RancanganTukar['petikan'] = [];
  let terbaik: { yuran: number; keluar: bigint } | null = null;
  for (const yuran of t.yuran) {
    try {
      const { result } = await klien.simulateContract({
        address: getAddress(t.pemetik),
        abi: ABI_PEMETIK,
        functionName: 'quoteExactInputSingle',
        args: [{ tokenIn: getAddress(t.token_masuk), tokenOut: getAddress(r.usdt_kontrak), amountIn: masuk, fee: yuran, sqrtPriceLimitX96: 0n }],
      });
      petikan.push({ yuran, keluar: result[0].toString(), ralat: null });
      if (!terbaik || result[0] > terbaik.keluar) terbaik = { yuran, keluar: result[0] };
    } catch (e) {
      petikan.push({ yuran, keluar: null, ralat: e instanceof Error ? e.name : 'error' });
    }
  }
  if (!terbaik || terbaik.keluar === 0n) throw new Error('no fee tier quoted a CELO → USDT swap');
  return { yuran: terbaik.yuran, masuk, keluar: terbaik.keluar, keluarMin: (terbaik.keluar * BigInt(10_000 - t.gelincir_bps)) / 10_000n, petikan };
}

/** The two writes of a swap; the wallet must come from bukaDompet (attribution tag + live switch). */
export interface DompetTukar {
  writeContract(a: { address: Address; abi: typeof ABI_LULUS | typeof ABI_PENGHALA; functionName: 'approve' | 'exactInputSingle'; args: readonly unknown[] }): Promise<Hash>;
}

/** Sends approve, waits for it to land (the swap's gas estimate needs the allowance), then the swap. */
export async function laksanaTukar(
  t: Tukar,
  r: Pick<Rantaian, 'usdt_kontrak' | 'dompet_ejen'>,
  p: RancanganTukar,
  dompet: DompetTukar,
  tunggu: (h: Hash) => Promise<void>,
): Promise<{ lulus: Hash; tukar: Hash }> {
  const lulus = await dompet.writeContract({ address: getAddress(t.token_masuk), abi: ABI_LULUS, functionName: 'approve', args: [getAddress(t.penghala), p.masuk] });
  await tunggu(lulus);
  const tukar = await dompet.writeContract({
    address: getAddress(t.penghala),
    abi: ABI_PENGHALA,
    functionName: 'exactInputSingle',
    args: [{ tokenIn: getAddress(t.token_masuk), tokenOut: getAddress(r.usdt_kontrak), fee: p.yuran, recipient: getAddress(r.dompet_ejen), amountIn: p.masuk, amountOutMinimum: p.keluarMin, sqrtPriceLimitX96: 0n }],
  });
  return { lulus, tukar };
}
