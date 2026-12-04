// POST /api/agen/semak: another agent asks "is this shop's site in step with its Instagram?". Every answer costs a
// paid x402 read, so Selaras answers only agents with a real human behind them (Self Agent ID: age ≥ 18, OFAC, fresh
// proof) and caps answers per human per day. No proof = 403 before any payment. Verifier or chain error = 503.
import { SelfAgentVerifier } from '@selfxyz/agent-sdk';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { baris, type Baris } from '../lejar/lejar.js';
import { t, type Lang, type Messages } from '../i18n.js';
import type { Identiti } from './identiti-config.js';
import { cincangNullifier, type StorKuota } from './kuota.js';

/** The subset of SelfAgentVerifier.verify the gate uses; tests pass a fake that never touches the network. */
export interface Pengesah {
  verify(p: { signature: string; timestamp: string; method: string; url: string; body?: string; keytype?: string; agentKey?: string }): Promise<{
    valid: boolean;
    agentId: bigint;
    nullifier: bigint;
    error?: string;
  }>;
}

/** One paid check of a site; `hash` is the payment transaction. Throws when the read could not be paid. */
export type SemakLaman = (laman: string, agentId: string) => Promise<{ seiring: boolean; hash: string }>;

export interface GerbangDeps {
  identiti: Identiti;
  pengesah: Pengesah | null;
  /** Absent until the mainnet payment path exists (PS3): the gate then answers 503 after verifying, never pays. */
  semak: SemakLaman | null;
  kuota: StorKuota;
  mesej: Record<Lang, Messages>;
  tulisLejar: (b: Baris) => void;
  kini: () => Date;
}

export const LALUAN = '/api/agen/semak';

export function buatPengesah(c: Identiti): SelfAgentVerifier {
  const b = SelfAgentVerifier.create().network(c.rangkaian).requireAge(c.umur_min).sybilLimit(c.sybil_had).replayProtection(true);
  return (c.ofac ? b.requireOFAC() : b).build();
}

const satu = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

function bahasa(req: FastifyRequest): Lang {
  return /^ms\b/i.test(satu(req.headers['accept-language']) ?? '') ? 'ms' : 'en';
}

function bacaLaman(badan: string): string | null {
  try {
    const o = JSON.parse(badan) as unknown;
    return typeof o === 'object' && o !== null && typeof (o as { laman?: unknown }).laman === 'string' ? (o as { laman: string }).laman : null;
  } catch {
    return null;
  }
}

export function daftarGerbangManusia(app: FastifyInstance, d: GerbangDeps): void {
  app.register(async (sub) => {
    // The signature covers the exact body bytes, so this route keeps them raw instead of parsing JSON.
    sub.removeAllContentTypeParsers();
    sub.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
    sub.post(LALUAN, async (req, reply) => jawab(d, req, reply));
  });
}

async function jawab(d: GerbangDeps, req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
  const lang = bahasa(req);
  const m = (kunci: string, v: Record<string, string> = {}): string => t(d.mesej[lang], kunci, v);
  if (!d.identiti.hidup || !d.pengesah) return reply.code(404).send({ ralat: m('agen.tutup') });
  const tandatangan = satu(req.headers['x-self-agent-signature']);
  const cap = satu(req.headers['x-self-agent-timestamp']);
  if (!tandatangan || !cap) return reply.code(403).send({ ditolak: m('agen.tiada_bukti') });
  const badan = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  let hasil: Awaited<ReturnType<Pengesah['verify']>>;
  try {
    const keytype = satu(req.headers['x-self-agent-keytype']);
    const agentKey = satu(req.headers['x-self-agent-key']);
    hasil = await d.pengesah.verify({
      signature: tandatangan,
      timestamp: cap,
      method: req.method,
      url: req.url,
      body: badan,
      ...(keytype ? { keytype } : {}),
      ...(agentKey ? { agentKey } : {}),
    });
  } catch {
    return reply.code(503).send({ ralat: m('agen.tidak_tersedia') });
  }
  if (!hasil.valid) return reply.code(403).send({ ditolak: m('agen.tidak_sah', { sebab: hasil.error ?? 'unverified' }) });
  if (hasil.nullifier === 0n) return reply.code(403).send({ ditolak: m('agen.tiada_manusia') });
  const agentId = hasil.agentId.toString();
  const nullifier_cincang = cincangNullifier(hasil.nullifier);
  const laman = bacaLaman(badan);
  const lejar = (keputusan: string, lagi: Record<string, unknown> = {}): void =>
    d.tulisLejar(baris('ejen-luar', `agen-${agentId}`, laman ?? '-', { agent_id: agentId, keputusan, nullifier_cincang, ...lagi }, d.kini()));
  if (laman === null || !d.identiti.laman_dibenar.includes(laman)) return reply.code(400).send({ ralat: m('agen.laman_salah') });
  if (!d.semak) {
    lejar('tiada-bayaran');
    return reply.code(503).send({ ralat: m('agen.tidak_tersedia') });
  }
  if (!d.kuota.ambil(nullifier_cincang, d.kini().toISOString().slice(0, 10))) {
    lejar('kuota');
    return reply.code(429).send({ ditolak: m('agen.kuota', { had: String(d.identiti.kuota_sehari_per_manusia) }) });
  }
  try {
    const s = await d.semak(laman, agentId);
    lejar('lulus', { seiring: s.seiring, hash: s.hash });
    return reply.code(200).send({ agentId, laman, seiring: s.seiring, bacaan: { hash: s.hash } });
  } catch {
    lejar('ralat');
    return reply.code(503).send({ ralat: m('agen.tidak_tersedia') });
  }
}
