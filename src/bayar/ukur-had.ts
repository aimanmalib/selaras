// Spending-rule measurement (decision 0018, REDTEAM R5). The track's condition is met only by a refusal Agent Vault
// itself sends, so this tool sends ONE wallet-A payment for the route kept above the card's per-payment rule, straight
// to the proxy — our own budget guard is deliberately not in the path, because a refusal from our code is not proof.
// A refusal (or any answer that carries no third-party data) is recorded exactly as it arrived under docs/proof/had/.
// A paid answer carries the seller's data (other people's posts), so only its payment fields and the sha256 of the
// raw body are kept (JURI-P2 JC3). A record is marked proof only when Agent Vault answered with a card-control code.
// `--kering` (the default until the live switch is set) reads the free 402 quote and prints the plan; no payment.
import { createHash } from 'node:crypto';
import type { Bajet, PerananUjian, Sumber } from '../config.js';
import { bayarA, type Ambil } from './dompet-a.js';
import type { HasilBayar } from './hasil.js';

export interface RancanganHad {
  sumber: string;
  /** Which Agent Vault rule the call tests (config/sumber.json `peranan`). */
  peranan: PerananUjian;
  url: string;
  /** Price the gateway quoted (USD). */
  harga: number;
  had_per_bayaran: number;
  /** True when the quoted price is above the per-payment rule, so Agent Vault is expected to refuse. */
  melebihi: boolean;
}

export interface RekodHad {
  masa: string;
  asal: 'agent-vault';
  /** true only for an Agent Vault card-control refusal. */
  bukti: boolean;
  sumber: string;
  harga: number;
  had_per_bayaran: number;
  /** Absent in records taken before the seller-rule test existed (they all tested the per-payment limit). */
  peranan?: PerananUjian;
  kod: string | null;
  /** Agent Vault's approval request when it held the payment for the owner (HTTP 202 pending). */
  kelulusan?: { id: string | null; tamat: string | null };
  status_http: number | null;
  /** The proxy's answer exactly as received, for answers with no third-party data. Agent Vault never echoes the API key. */
  badan_mentah: string | null;
  /** For a paid answer: payment fields only, plus the sha256 of the raw body that was not kept. */
  dibayar?: RingkasanBayar;
  catatan: string;
}

export interface RingkasanBayar {
  outcome: string | null;
  txHash: string | null;
  amount: string | null;
  capability: string | null;
  /** sha256 (hex) of the proxy's raw answer text. */
  sha256: string;
}

const teksAtauNull = (v: unknown): string | null => (v === undefined || v === null ? null : String(v));

/** Keeps the payment fields of a paid answer and drops the seller's data. The inner body may be truncated JSON. */
export function ringkasBayar(teks: string): RingkasanBayar {
  const sha256 = createHash('sha256').update(teks, 'utf8').digest('hex');
  let v: Record<string, unknown> = {};
  try {
    const j: unknown = JSON.parse(teks);
    if (j && typeof j === 'object') v = j as Record<string, unknown>;
  } catch {
    /* not JSON: only the hash is kept */
  }
  const dalam = typeof v.body === 'string' ? /"capability"\s*:\s*"([^"]{1,200})"/.exec(v.body) : null;
  return { outcome: teksAtauNull(v.outcome), txHash: teksAtauNull(v.txHash), amount: teksAtauNull(v.amount), capability: dalam?.[1] ?? null, sha256 };
}

export function sumberUjianHad(s: Sumber, peranan: PerananUjian = 'ujian-had'): Sumber['sumber'][number] {
  const x = s.sumber.find((y) => y.peranan === peranan);
  if (!x) throw new Error(`config/sumber.json has no ${peranan} source`);
  return x;
}

export function rancang(b: Bajet, s: Sumber, harga: number, peranan: PerananUjian = 'ujian-had'): RancanganHad {
  const x = sumberUjianHad(s, peranan);
  const had = b.had_kad_agent_vault.per_bayaran;
  return { sumber: x.id, peranan, url: `${s.gerbang_buy}${x.laluan}`, harga, had_per_bayaran: had, melebihi: harga > had };
}

/** The seller-rule test needs a price under the cap (so only the seller rule applies); the limit tests need one above it. */
export function patutDiukur(p: RancanganHad): boolean {
  return p.peranan === 'ujian-penjual' ? !p.melebihi : p.melebihi;
}

/** Wraps a fetch so the raw answer the proxy sent is kept next to the parsed outcome. */
export function ambilRakam(ambil: Ambil): { ambil: Ambil; terakhir: () => { status: number; teks: string } | null } {
  let akhir: { status: number; teks: string } | null = null;
  return {
    ambil: async (url, init) => {
      const j = await ambil(url, init);
      const teks = await j.text();
      akhir = { status: j.status, teks };
      return { status: j.status, text: async () => teks };
    },
    terakhir: () => akhir,
  };
}

/** Turns one wallet-A answer into the record for docs/proof/had/. Only Agent Vault answers ever reach here. */
export function rekodHad(p: RancanganHad, h: HasilBayar, mentah: { status: number; teks: string } | null, kini: Date): RekodHad {
  const asas = { masa: kini.toISOString(), asal: 'agent-vault' as const, sumber: p.sumber, peranan: p.peranan, harga: p.harga, had_per_bayaran: p.had_per_bayaran, status_http: mentah?.status ?? null, badan_mentah: mentah?.teks ?? null };
  if (h.jenis === 'ditolak-had') return { ...asas, bukti: true, kod: h.kod, catatan: 'Agent Vault refused under its card controls' };
  if (h.jenis === 'bayar') {
    const dibayar = mentah ? ringkasBayar(mentah.teks) : undefined;
    return { ...asas, badan_mentah: null, ...(dibayar ? { dibayar } : {}), bukti: false, kod: null, catatan: 'Agent Vault paid: the configured rule was not enforced' };
  }
  // Held for the owner: an Agent Vault rule stopped the payment and nothing was paid (JURI-P3 JD1, Varian S).
  if (h.jenis === 'menunggu-pemilik') {
    return { ...asas, bukti: true, kod: 'pending', kelulusan: { id: h.idKelulusan, tamat: h.tamat }, catatan: 'Agent Vault held the payment and asked the owner to approve; nothing was paid' };
  }
  return { ...asas, bukti: false, kod: h.kod, catatan: 'Agent Vault answered with an error that is not a card control' };
}

export async function ukurHad(
  b: Bajet,
  p: RancanganHad,
  av: { kunciApi: string; kad: string },
  ambil: Ambil,
  q: { badan: string; kunci: string; kini: Date },
): Promise<RekodHad> {
  const r = ambilRakam(ambil);
  const h = await bayarA(r.ambil, b.agent_vault, av.kunciApi, { kad: av.kad, url: p.url, kaedah: 'POST', badan: q.badan, maks: p.harga, kunci: q.kunci });
  return rekodHad(p, h, r.terakhir(), q.kini);
}

/**
 * The ledger line a measurement leaves: Agent Vault's own refusal (counted as T3), or the payment it let through, so a
 * paid test read shows on /lejar like any other payment. Errors leave no line. `rekod` is the proof file in the repo.
 */
export function barisLejarHad(r: RekodHad, rekod: string): { jenis: 'ditolak-had' | 'menunggu-pemilik' | 'bayar'; medan: Record<string, unknown> } | null {
  const asas = { dompet: 'A', sumber: r.sumber, rangkaian: 'celo', sandbox: false, rekod };
  if (r.bukti && r.kelulusan) return { jenis: 'menunggu-pemilik', medan: { ...asas, harga: r.harga, kod: r.kod, id_kelulusan: r.kelulusan.id, tamat: r.kelulusan.tamat, ujian_had: true } };
  if (r.bukti) return { jenis: 'ditolak-had', medan: { ...asas, harga: r.harga, kod: r.kod } };
  const tx = r.dibayar?.txHash;
  if (r.dibayar?.outcome === 'paid' && typeof tx === 'string' && /^0x[0-9a-fA-F]{64}$/.test(tx)) {
    return { jenis: 'bayar', medan: { ...asas, jumlah: r.dibayar.amount ?? String(r.harga), token: 'USDT', hash: tx, status_http: r.status_http, ujian_had: true } };
  }
  return null;
}
