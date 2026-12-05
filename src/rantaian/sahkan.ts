// `npm run verify` (PRD §5.8): no keys, public RPC only. Checks the ERC-8004 owner, that every recorded transaction
// succeeded, that our own transactions carry our attribution code, that the registration emitted the configured id
// for the agent wallet, and that each payment is a token transfer from wallet A or B to the buy recipient for the
// recorded amount, sent on chain by the x402 facilitator in config/rantaian.json. Several nodes are tried before a check FAILs, because
// some nodes return an empty receipt for older transactions (measured 2 Dec 2026).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { verifyTx, type TxClient } from '@celo/attribution-tags';
import { decodeEventLog, getAddress, parseUnits, type Hash, type Log } from 'viem';
import { REPO_ROOT, type Rantaian } from '../config.js';
import { ABI_REGISTRI, ABI_TOKEN } from './abi.js';
import { idDariResit } from './identiti.js';

export type Dompet = 'ejen' | 'A' | 'B';
export interface TxBukti {
  hash: Hash;
  jenis: 'daftar' | 'pindah' | 'resit' | 'bayar';
  dompet: Dompet;
  /** Token amount as a decimal string (payments only), e.g. "0.005". */
  jumlah?: string;
}

/** One RPC node as verify sees it. A viem PublicClient satisfies this. */
export interface Nod extends TxClient {
  getTransaction(a: { hash: Hash }): Promise<{ input?: string; to?: string | null; from?: string } | null | undefined>;
  getTransactionReceipt(a: { hash: Hash }): Promise<{ status: 'success' | 'reverted'; logs: Log[] } | null>;
  readContract(a: { address: `0x${string}`; abi: typeof ABI_REGISTRI; functionName: 'ownerOf'; args: [bigint] }): Promise<`0x${string}`>;
}

export interface Baris {
  ok: boolean | null;
  teks: string;
}

export const FAIL_PROOF = 'docs/proof/rantaian.json';

export function bacaBukti(root = REPO_ROOT): TxBukti[] {
  const p = path.join(root, FAIL_PROOF);
  if (!existsSync(p)) return [];
  const v = JSON.parse(readFileSync(p, 'utf8')) as { transaksi?: TxBukti[] };
  return v.transaksi ?? [];
}

/** First answer that is neither an error nor empty, trying each node in order. */
async function pertama<T>(nod: Nod[], f: (n: Nod) => Promise<T | null | undefined>): Promise<T | null> {
  for (const n of nod) {
    try {
      const v = await f(n);
      if (v !== null && v !== undefined) return v;
    } catch {
      // try the next node
    }
  }
  return null;
}

function alamatDompet(d: Dompet, r: Rantaian): string | null {
  if (d === 'A') return r.dompet_peti;
  return r.dompet_ejen; // the agent EOA is also wallet B (buy CLI)
}

function pendek(h: string): string {
  return `${h.slice(0, 10)}…`;
}

export function adaPindahan(logs: readonly Log[], r: Rantaian, dari: string, jumlah: string): boolean {
  const mahu = parseUnits(jumlah, r.usdt_perpuluhan);
  for (const l of logs) {
    if (getAddress(l.address) !== getAddress(r.usdt_kontrak)) continue;
    try {
      const e = decodeEventLog({ abi: ABI_TOKEN, data: l.data, topics: l.topics, eventName: 'Transfer' });
      if (getAddress(e.args.from) === getAddress(dari) && getAddress(e.args.to) === getAddress(r.penerima_buy) && e.args.value === mahu) return true;
    } catch {
      // not a Transfer
    }
  }
  return false;
}

export async function sahkan(r: Rantaian, bukti: TxBukti[], nod: Nod[]): Promise<Baris[]> {
  const out: Baris[] = [];
  if (r.id_ejen === null) {
    out.push({ ok: null, teks: 'identity: not registered yet' });
  } else {
    const id = r.id_ejen;
    const pemilik = await pertama(nod, (n) =>
      n.readContract({ address: getAddress(r.registri_identiti), abi: ABI_REGISTRI, functionName: 'ownerOf', args: [BigInt(id)] }),
    );
    const ok = pemilik !== null && getAddress(pemilik) === getAddress(r.dompet_ejen);
    out.push({ ok, teks: `identity #${id} owner ${pemilik ?? 'unreadable'} ${ok ? '= agent wallet' : '≠ agent wallet'}` });
  }
  if (bukti.length === 0) out.push({ ok: null, teks: `transactions: none recorded in ${FAIL_PROOF} yet` });
  for (const t of bukti) {
    const label = `${t.jenis} ${pendek(t.hash)}`;
    const resit = await pertama(nod, (n) => n.getTransactionReceipt({ hash: t.hash }));
    if (!resit) {
      out.push({ ok: false, teks: `${label}: no receipt from any node` });
      continue;
    }
    out.push({ ok: resit.status === 'success', teks: `${label}: ${resit.status}` });
    if (t.dompet === 'ejen') {
      const kod = r.kod_atribusi;
      const tag = await pertama(nod, (n) => verifyTx({ client: n, hash: t.hash }));
      const ok = kod !== null && tag !== null && tag.codes.includes(kod);
      out.push({ ok, teks: `${label}: attribution ${tag ? tag.codes.join(',') : 'none'}${ok ? '' : ` (want ${kod ?? 'a configured code'})`}` });
    }
    if (t.jenis === 'daftar') {
      let id: number | null = null;
      try {
        id = idDariResit(resit.logs, r);
      } catch {
        // no Registered event for the agent wallet
      }
      const ok = id !== null && id === r.id_ejen;
      out.push({ ok, teks: `${label}: Registered id ${id ?? 'none'}${ok ? ' = id_ejen' : ` (want ${r.id_ejen ?? 'id_ejen in config'})`}` });
    }
    if (t.jenis === 'bayar') {
      const tx = await pertama(nod, (n) => n.getTransaction({ hash: t.hash }));
      const dari = tx?.from ? getAddress(tx.from) : null;
      const okF = dari !== null && dari === getAddress(r.fasilitator_x402);
      out.push({ ok: okF, teks: `${label}: sent by ${dari ?? 'unreadable'}${okF ? ' = x402 facilitator' : ` (want ${getAddress(r.fasilitator_x402)})`}` });

      const pembayar = alamatDompet(t.dompet, r);
      const ok = pembayar !== null && t.jumlah !== undefined && adaPindahan(resit.logs, r, pembayar, t.jumlah);
      out.push({ ok, teks: `${label}: transfer ${t.jumlah ?? '?'} from wallet ${t.dompet} to the buy recipient${ok ? '' : ' not found'}` });
    }
  }
  return out;
}

/** Print PASS / FAIL / PENDING lines; exit code is non-zero when any line FAILs. */
export function cetak(baris: Baris[], log: (s: string) => void = console.log): number {
  for (const b of baris) log(`${b.ok === null ? 'PENDING' : b.ok ? 'PASS' : 'FAIL'} ${b.teks}`);
  return baris.some((b) => b.ok === false) ? 1 : 0;
}
