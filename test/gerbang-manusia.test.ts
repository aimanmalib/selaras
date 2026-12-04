// Self Agent ID gate on POST /api/agen/semak, driven with real SDK request signing and a fake verifier that
// recovers the signer from the exact bytes (no network). The paid check is a counter, so "never paid" is measured.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { SelfAgent, SelfAgentVerifier, computeSigningMessage } from '@selfxyz/agent-sdk';
import { generatePrivateKey } from 'viem/accounts';
import { recoverMessageAddress, type Hex } from 'viem';
import { binaApp, binaKonteks } from '../src/web/pelayan.js';
import { baca } from '../src/lejar/lejar.js';
import { buatPengesah, LALUAN, type Pengesah } from '../src/identiti/gerbang-manusia.js';
import { checkIdentiti, loadIdentiti } from '../src/identiti/identiti-config.js';

const HASH = `0x${'cd'.repeat(32)}`;
const KINI = Date.parse('2026-12-04T05:00:00Z');
const NULLIFIER = 987654321n;

let tmp: string;
let app: FastifyInstance;
let dibayar: number;
const berdaftar = new Map<string, { agentId: bigint; nullifier: bigint }>();

function ejen(agentId: bigint | null, nullifier = NULLIFIER): SelfAgent {
  const a = new SelfAgent({ privateKey: generatePrivateKey(), network: 'mainnet' });
  if (agentId !== null) berdaftar.set(a.address.toLowerCase(), { agentId, nullifier });
  return a;
}

const palsu: Pengesah = {
  async verify(p) {
    const mesej = computeSigningMessage(p.timestamp, p.method, p.url, p.body) as Hex;
    const alamat = (await recoverMessageAddress({ message: { raw: mesej }, signature: p.signature as Hex })).toLowerCase();
    const r = berdaftar.get(alamat);
    return r ? { valid: true, ...r } : { valid: false, agentId: 0n, nullifier: 0n, error: 'Agent not registered' };
  },
};

function bina(o: { pengesah?: Pengesah | null; hidup?: boolean; semak?: boolean } = {}): void {
  const k = binaKonteks({
    folderContoh: path.join(tmp, 'contoh'),
    folderLejar: path.join(tmp, 'lejar'),
    failKelulusan: path.join(tmp, 'kelulusan', 'kelulusan.json'),
    failKuota: path.join(tmp, 'identiti', 'kuota.json'),
    jam: () => KINI,
    identitiHidup: o.hidup ?? true,
    pengesah: o.pengesah === undefined ? palsu : o.pengesah,
    semakAgen:
      o.semak === false
        ? null
        : async () => {
            dibayar += 1;
            return { seiring: true, hash: HASH };
          },
  });
  app = binaApp(k);
}

async function tanya(a: SelfAgent | null, badan = '{"laman":"contoh"}', ubah?: string) {
  const h = a ? await a.signRequest('POST', LALUAN, badan) : {};
  return app.inject({ method: 'POST', url: LALUAN, headers: { ...h, 'content-type': 'application/json' }, payload: ubah ?? badan });
}

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'selaras-agen-'));
  dibayar = 0;
  berdaftar.clear();
  bina();
});

afterEach(async () => {
  await app.close();
  rmSync(tmp, { recursive: true, force: true });
});

describe('Self Agent ID gate', () => {
  it('answers a verified agent with one paid check and logs a hashed nullifier only', async () => {
    const j = await tanya(ejen(41n));
    expect(j.statusCode).toBe(200);
    expect(j.json()).toEqual({ agentId: '41', laman: 'contoh', seiring: true, bacaan: { hash: HASH } });
    expect(dibayar).toBe(1);
    const l = baca(path.join(tmp, 'lejar')).filter((b) => b.jenis === 'ejen-luar');
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ agent_id: '41', keputusan: 'lulus', hash: HASH });
    expect(JSON.stringify(l)).not.toContain(NULLIFIER.toString());
  });

  it('refuses an unsigned request with 403 before any payment', async () => {
    const j = await tanya(null);
    expect(j.statusCode).toBe(403);
    expect(j.json()).toHaveProperty('ditolak');
    expect(dibayar).toBe(0);
  });

  it('refuses an unregistered agent with 403 and never pays', async () => {
    const j = await tanya(ejen(null));
    expect(j.statusCode).toBe(403);
    expect(j.json().ditolak).toContain('Agent not registered');
    expect(dibayar).toBe(0);
  });

  it('refuses a body changed after signing', async () => {
    const j = await tanya(ejen(7n), '{"laman":"contoh"}', '{"laman":"contoh" }');
    expect(j.statusCode).toBe(403);
    expect(dibayar).toBe(0);
  });

  it('shares the daily quota across two agents of the same human', async () => {
    const had = loadIdentiti().kuota_sehari_per_manusia;
    const a = ejen(1n);
    const b = ejen(2n);
    for (let i = 0; i < had; i += 1) expect((await tanya(i % 2 === 0 ? a : b)).statusCode).toBe(200);
    const j = await tanya(b);
    expect(j.statusCode).toBe(429);
    expect(dibayar).toBe(had);
    expect((await tanya(ejen(3n, NULLIFIER + 1n))).statusCode).toBe(200);
  });

  it('fails closed with 503 when the verifier errors', async () => {
    bina({ pengesah: { verify: () => Promise.reject(new Error('rpc down')) } });
    expect((await tanya(ejen(5n))).statusCode).toBe(503);
    expect(dibayar).toBe(0);
  });

  it('answers 503 without paying while no paid check is wired', async () => {
    bina({ semak: false });
    expect((await tanya(ejen(6n))).statusCode).toBe(503);
    expect(baca(path.join(tmp, 'lejar')).map((b) => b.keputusan)).toEqual(['tiada-bayaran']);
  });

  it('rejects a site outside the allowed list', async () => {
    expect((await tanya(ejen(8n), '{"laman":"lain"}')).statusCode).toBe(400);
    expect(dibayar).toBe(0);
  });

  it('is 404 while switched off', async () => {
    bina({ hidup: false, pengesah: null });
    expect((await tanya(ejen(9n))).statusCode).toBe(404);
  });

  it('answers in Malay when asked', async () => {
    const j = await app.inject({ method: 'POST', url: LALUAN, headers: { 'accept-language': 'ms-MY' }, payload: '{}' });
    expect(j.json().ditolak).toMatch(/Pengepala/);
  });
});

describe('identiti config', () => {
  it('ships switched off, on mainnet, with a sybil limit that keeps nullifiers', () => {
    const c = loadIdentiti();
    expect(c.hidup).toBe(false);
    expect(c.rangkaian).toBe('mainnet');
    expect(c.sybil_had).toBeGreaterThanOrEqual(2);
    expect(c.laluan_kunci_ejen.startsWith('~/')).toBe(true);
  });

  it('refuses sybil limits 0 and 1', () => {
    const c = JSON.parse(readFileSync(path.resolve('config/identiti.json'), 'utf8')) as Record<string, unknown>;
    expect(() => checkIdentiti({ ...c, sybil_had: 1 })).toThrow(/sybil_had/);
    expect(() => checkIdentiti({ ...c, sybil_had: 0 })).toThrow(/sybil_had/);
  });

  it('builds the SDK verifier from config without touching the network', () => {
    expect(buatPengesah(loadIdentiti())).toBeInstanceOf(SelfAgentVerifier);
  });
});
