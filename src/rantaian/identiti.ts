// ERC-8004 identity (PRD K30): registered FROM the agent wallet with a tagged transaction; the id is read from the
// Registered event in the receipt. The registration file (/agent.json) points back at that id and registry.
import { decodeEventLog, getAddress, type Hash, type Log } from 'viem';
import type { Kad, Rantaian } from '../config.js';
import { ABI_REGISTRI } from './abi.js';
import { RantaianError } from './klien.js';


/** CAIP-10 style registry id: eip155:<chain>:<registry>. */
export function idRegistri(r: Pick<Rantaian, 'rantai_id' | 'registri_identiti'>): string {
  return `eip155:${r.rantai_id}:${getAddress(r.registri_identiti)}`;
}

/** The ERC-8004 registration file served at /agent.json. `registrations` is empty until the id exists. */
export function kadEjen(k: Kad, r: Pick<Rantaian, 'rantai_id' | 'registri_identiti' | 'id_ejen' | 'dompet_ejen'>) {
  return {
    type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
    name: k.nama,
    description: k.keterangan,
    image: k.imej,
    services: [
      { name: 'web', endpoint: k.laman },
      { name: 'agentWallet', endpoint: `eip155:${r.rantai_id}:${getAddress(r.dompet_ejen)}` },
    ],
    x402Support: k.x402,
    active: true,
    registrations: r.id_ejen === null ? [] : [{ agentId: r.id_ejen, agentRegistry: idRegistri(r) }],
    supportedTrust: k.amanah,
  };
}

/** Read the agent id from a registration receipt. Only a Registered event from the configured registry counts. */
export function idDariResit(logs: readonly Log[], r: Pick<Rantaian, 'registri_identiti' | 'dompet_ejen'>): number {
  const registri = getAddress(r.registri_identiti);
  for (const l of logs) {
    if (getAddress(l.address) !== registri) continue;
    try {
      const e = decodeEventLog({ abi: ABI_REGISTRI, data: l.data, topics: l.topics, eventName: 'Registered' });
      if (getAddress(e.args.owner) !== getAddress(r.dompet_ejen)) continue;
      return Number(e.args.agentId);
    } catch {
      // another event from the registry (Transfer, metadata); keep looking
    }
  }
  throw new RantaianError('tiada_peristiwa', 'no Registered event for the agent wallet in this receipt');
}

export interface Penghantar {
  writeContract(a: { address: `0x${string}`; abi: typeof ABI_REGISTRI; functionName: 'register'; args: [string] }): Promise<Hash>;
}
export interface PenungguResit {
  waitForTransactionReceipt(a: { hash: Hash }): Promise<{ status: 'success' | 'reverted'; logs: Log[] }>;
}

/** Register the agent. `dompet` must come from bukaPenandatangan (guarded and tagged). Returns the tx hash and the new id. */
export async function daftar(dompet: Penghantar, baca: PenungguResit, r: Rantaian, uri: string): Promise<{ hash: Hash; id: number }> {
  const hash = await dompet.writeContract({
    address: getAddress(r.registri_identiti),
    abi: ABI_REGISTRI,
    functionName: 'register',
    args: [uri],
  });
  const resit = await baca.waitForTransactionReceipt({ hash });
  if (resit.status !== 'success') throw new RantaianError('tiada_peristiwa', `registration ${hash} reverted`);
  return { hash, id: idDariResit(resit.logs, r) };
}
