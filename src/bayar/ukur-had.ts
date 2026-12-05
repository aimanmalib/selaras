// Spending-rule measurement (decision 0018, REDTEAM R5). The track's condition is met only by a refusal Agent Vault
// itself sends, so this tool sends ONE wallet-A payment for the route kept above the card's per-payment rule, straight
// to the proxy — our own budget guard is deliberately not in the path, because a refusal from our code is not proof.
// It records the proxy's answer exactly as it arrived (status + raw text) under docs/proof/had/. A record is marked
// proof only when Agent Vault answered with one of its card-control codes; anything else is kept, marked not-proof.
// `--kering` (the default until the live switch is set) reads the free 402 quote and prints the plan; no payment.
import type { Bajet, Sumber } from '../config.js';
import { bayarA, type Ambil } from './dompet-a.js';
import type { HasilBayar } from './hasil.js';

export interface RancanganHad {
  sumber: string;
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
  kod: string | null;
  status_http: number | null;
  /** The proxy's answer exactly as received. Agent Vault never echoes the API key. */
  badan_mentah: string | null;
  catatan: string;
}

export function sumberUjianHad(s: Sumber): Sumber['sumber'][number] {
  const x = s.sumber.find((y) => y.peranan === 'ujian-had');
  if (!x) throw new Error('config/sumber.json has no ujian-had source');
  return x;
}

export function rancang(b: Bajet, s: Sumber, harga: number): RancanganHad {
  const x = sumberUjianHad(s);
  const had = b.had_kad_agent_vault.per_bayaran;
  return { sumber: x.id, url: `${s.gerbang_buy}${x.laluan}`, harga, had_per_bayaran: had, melebihi: harga > had };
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
  const asas = { masa: kini.toISOString(), asal: 'agent-vault' as const, sumber: p.sumber, harga: p.harga, had_per_bayaran: p.had_per_bayaran, status_http: mentah?.status ?? null, badan_mentah: mentah?.teks ?? null };
  if (h.jenis === 'ditolak-had') return { ...asas, bukti: true, kod: h.kod, catatan: 'Agent Vault refused under its card controls' };
  if (h.jenis === 'bayar') return { ...asas, bukti: false, kod: null, catatan: 'Agent Vault paid: the configured rule was not enforced' };
  if (h.jenis === 'menunggu-pemilik') return { ...asas, bukti: false, kod: 'menunggu-pemilik', catatan: 'Agent Vault asked the owner to approve' };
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
