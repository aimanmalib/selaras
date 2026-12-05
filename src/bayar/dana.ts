// Funds check before the first payment (decision 0018): USD₮ and CELO balances of the agent EOA (wallet B) and the
// Agent Vault wallet (wallet A, once its address is in config) over the public RPC. When no wallet holds the price of
// the cheapest route in the fallback order, the run stops with a named "funds" message and makes no attempt.
// x402 on Celo is a signed transfer authorisation the facilitator submits, so wallet B needs USD₮, not gas.
import { formatUnits, parseAbi, type Address } from 'viem';
import type { Rantaian, Sumber } from '../config.js';
import { urutanSandaran } from './sandaran.js';

const ABI_ERC20 = parseAbi(['function balanceOf(address) view returns (uint256)']);

/** The two reads the check needs; a viem public client satisfies it. */
export interface PembacaBaki {
  getBalance(a: { address: Address }): Promise<bigint>;
  readContract(a: { address: Address; abi: typeof ABI_ERC20; functionName: 'balanceOf'; args: readonly [Address] }): Promise<bigint>;
}

export interface BakiDompet {
  dompet: 'A' | 'B';
  alamat: string;
  usdt: string;
  celo: string;
}

export interface HasilDana {
  baki: BakiDompet[];
  /** Price cap of the cheapest route in the fallback order (USD). */
  termurah: number;
  cukup: boolean;
  /** Set when not enough: names the two ways funds arrive (faucet item, or the owner's note). */
  mesej: string | null;
}

/** Faucet task for the event funds, and the only note that allows new money (PRD S3). */
export const MESEJ_DANA = 'funds: no wallet holds the cheapest route price. Waiting for the faucet task (k-5c530cf2) or the owner note "selaras dana ya"; no attempt made.';

export async function semakDana(r: Pick<Rantaian, 'dompet_ejen' | 'dompet_peti' | 'usdt_kontrak' | 'usdt_perpuluhan'>, s: Sumber, klien: PembacaBaki): Promise<HasilDana> {
  const termurah = Math.min(...urutanSandaran(s).map((x) => x.harga_maks));
  const dompet: { dompet: 'A' | 'B'; alamat: string }[] = [
    ...(r.dompet_peti ? [{ dompet: 'A' as const, alamat: r.dompet_peti }] : []),
    { dompet: 'B', alamat: r.dompet_ejen },
  ];
  const baki: BakiDompet[] = [];
  for (const d of dompet) {
    const alamat = d.alamat as Address;
    const [usdt, celo] = await Promise.all([
      klien.readContract({ address: r.usdt_kontrak as Address, abi: ABI_ERC20, functionName: 'balanceOf', args: [alamat] }),
      klien.getBalance({ address: alamat }),
    ]);
    baki.push({ dompet: d.dompet, alamat: d.alamat, usdt: formatUnits(usdt, r.usdt_perpuluhan), celo: formatUnits(celo, 18) });
  }
  const cukup = baki.some((b) => Number(b.usdt) >= termurah);
  return { baki, termurah, cukup, mesej: cukup ? null : MESEJ_DANA };
}

export { ABI_ERC20 };
