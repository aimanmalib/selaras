// The ONE place that builds a client able to send transactions (PRD §5.8, §0.3).
// Every transaction it sends carries the ERC-8021 attribution tag; with no tag in config/rantaian.json it refuses
// before anything reaches the network. No other file may call sendTransaction / writeContract.
// The account comes from src/rantaian/tandatangan.ts (decision 0014); this file never reads a key.
import { withAttribution } from '@celo/attribution-tags';
import { createPublicClient, createWalletClient, fallback, http, type Account, type Chain, type Transport } from 'viem';
import { celo, celoSepolia } from 'viem/chains';
import { mayTransact, type Rantaian } from '../config.js';
import { pagarHidup } from './tandatangan.js';

export class RantaianError extends Error {
  override name = 'RantaianError';
  constructor(
    readonly kod: 'tiada_atribusi' | 'rantai_asing' | 'resit_contoh' | 'kerja_belum_sah' | 'tiada_peristiwa' | 'atribusi_salah',
    mesej: string,
  ) {
    super(mesej);
  }
}

const RANTAI: Record<number, Chain> = { [celo.id]: celo, [celoSepolia.id]: celoSepolia };

export function rantaiViem(r: Pick<Rantaian, 'rantai_id'>): Chain {
  const c = RANTAI[r.rantai_id];
  if (!c) throw new RantaianError('rantai_asing', `chain ${r.rantai_id} is not supported`);
  return c;
}

/** Read transport over every configured RPC in order (publicnode → ankr → forno). */
export function angkutBaca(r: Pick<Rantaian, 'rpc'>): Transport {
  return fallback(r.rpc.map((u) => http(u, { timeout: 15_000 })));
}

export function klienBaca(r: Pick<Rantaian, 'rantai_id' | 'rpc'>, angkut: Transport = angkutBaca(r)) {
  return createPublicClient({ chain: rantaiViem(r), transport: angkut });
}

/**
 * Build the agent's signing client. Throws before any network call while dry-run is set, on mainnet without
 * SELARAS_HIDUP set to "1", or when the attribution tag is missing, so no untagged or unintended transaction can be sent
 * whatever the source of the account. Callers outside tests go through bukaPenandatangan.
 */
export function bukaDompet(r: Pick<Rantaian, 'rantai_id' | 'rpc' | 'kod_atribusi'>, akaun: Account, angkut: Transport = angkutBaca(r), env: NodeJS.ProcessEnv = process.env) {
  pagarHidup(env, r.rantai_id === celo.id); // PAGAR:hidup-klien
  if (!mayTransact(r)) throw new RantaianError('tiada_atribusi', 'no attribution tag in config/rantaian.json; refusing to send');
  const kod = (r.kod_atribusi as string).trim();
  return createWalletClient({ account: akaun, chain: rantaiViem(r), transport: angkut }).extend(withAttribution(kod));
}

export type Dompet = ReturnType<typeof bukaDompet>;
