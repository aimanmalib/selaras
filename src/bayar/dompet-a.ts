// Wallet A: the Agent Vault agent wallet, paid without the SDK through the proxy's POST /v1/wallet/pay (PRD K18).
// The API key travels only in the Authorization header; it is never returned, logged or put in a ledger line.
import type { Bajet } from '../config.js';
import { KUNCI_SAH } from './kunci.js';
import { KOD_HAD, KOD_KUNCI_SAMA, type HasilBayar } from './hasil.js';

export type Ambil = (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  status: number;
  text(): Promise<string>;
}>;

export interface PermintaanA {
  /** The agent wallet handle from the token catalog (`av_wallet_…`). */
  kad: string;
  url: string;
  kaedah: 'GET' | 'POST';
  badan?: string;
  /** USD cap, at most 6 decimals. */
  maks: number;
  kunci: string;
  token?: string;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
/** Agent Vault sends approvalExpiresAt as epoch milliseconds (measured 6 Dec); an ISO string is kept as it is. */
const masaIso = (v: unknown): string | null => (typeof v === 'number' && Number.isFinite(v) ? new Date(v).toISOString() : str(v));

function parse(teks: string): unknown {
  try {
    return JSON.parse(teks) as unknown;
  } catch {
    return null;
  }
}

/** Reads the proxy's answer into a HasilBayar. Exported for tests against recorded shapes. */
export function bacaJawapanA(status: number, v: unknown): HasilBayar {
  if (!isObj(v)) {
    return { jenis: 'ralat', dompet: 'A', kod: 'jawapan_bukan_json', mesej: `HTTP ${status} without a JSON answer`, dihantar: true, kunciSamaSahaja: true };
  }
  if (v.ok === true && v.outcome === 'paid') {
    const badan = str(v.body);
    return {
      jenis: 'bayar',
      dompet: 'A',
      hash: str(v.txHash),
      jumlah: v.amount === undefined || v.amount === null ? null : String(v.amount),
      token: str(v.token),
      rangkaian: str(v.network),
      statusHttp: typeof v.httpStatus === 'number' ? v.httpStatus : status,
      jawapan: badan === null ? null : parse(badan),
    };
  }
  if (status === 202 || v.outcome === 'pending' || v.waiting_on_owner === true) {
    return { jenis: 'menunggu-pemilik', dompet: 'A', idKelulusan: str(v.approvalId), tamat: masaIso(v.approvalExpiresAt) };
  }
  const kod = str(v.code) ?? (v.outcome === 'unpaid' ? 'unpaid' : 'tidak_diketahui');
  if (KOD_HAD.includes(kod)) return { jenis: 'ditolak-had', dompet: 'A', kod, badan: v };
  return {
    jenis: 'ralat',
    dompet: 'A',
    kod,
    mesej: str(v.message) ?? '',
    dihantar: v.sent !== false,
    kunciSamaSahaja: KOD_KUNCI_SAMA.includes(kod),
  };
}

export async function bayarA(ambil: Ambil, av: Bajet['agent_vault'], kunciApi: string, p: PermintaanA): Promise<HasilBayar> {
  if (!kunciApi) throw new Error('no Agent Vault API key in the environment');
  if (!p.kad.startsWith('av_wallet_')) throw new Error('card must be the agent wallet handle (av_wallet_…)');
  if (!p.url.startsWith('https://gateway.usebuy.ai/')) throw new Error('wallet A pays buy gateway routes only');
  if (!KUNCI_SAH.test(p.kunci)) throw new Error('idempotency key must be 8 to 64 safe characters');
  if (!(p.maks > 0)) throw new Error('maxAmount must be above 0');
  const permintaan: Obj = { card: p.kad, url: p.url, method: p.kaedah, maxAmount: p.maks.toFixed(6).replace(/\.?0+$/, ''), idempotencyKey: p.kunci };
  if (p.badan !== undefined) permintaan.body = p.badan;
  if (p.token) permintaan.token = p.token;
  const henti = new AbortController();
  const pemasa = setTimeout(() => henti.abort(), av.had_masa_saat * 1000);
  try {
    const j = await ambil(`${av.proksi}${av.laluan_bayar}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${kunciApi}`, 'content-type': 'application/json' },
      body: JSON.stringify(permintaan),
      signal: henti.signal,
    });
    return bacaJawapanA(j.status, parse(await j.text()));
  } catch (e) {
    // No answer: the proxy may have paid. Only the same key may ask again (write_outcome_unknown).
    return { jenis: 'ralat', dompet: 'A', kod: 'write_outcome_unknown', mesej: e instanceof Error ? e.name : 'error', dihantar: true, kunciSamaSahaja: true };
  } finally {
    clearTimeout(pemasa);
  }
}
