// Chain client (PRD §5.8, §0.3): no transaction without the attribution tag; every transaction ends with it.
// Runs against a fake RPC transport; nothing reaches a network. Dry run (SELARAS_KERING) is cleared only inside the
// blocks that need a sending client, and mainnet sending is opened by an injected env object, never process.env.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fromDataSuffix, toDataSuffix } from '@celo/attribution-tags';
import { custom, encodeAbiParameters, encodeEventTopics, getAddress, parseTransaction, type Hex, type Log } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT, loadKad, loadRantaian, type Rantaian } from '../src/config.js';
import { ABI_REGISTRI } from '../src/rantaian/abi.js';
import { daftar, idDariResit, kadEjen } from '../src/rantaian/identiti.js';
import { RantaianError, bukaDompet } from '../src/rantaian/klien.js';
import { cincangKerja, hantarResit, kanun } from '../src/rantaian/resit.js';
import { PagarKunciError } from '../src/rantaian/tandatangan.js';

const KOD = 'celo_ujian123';
const akaun = privateKeyToAccount(generatePrivateKey());
const HIDUP = { SELARAS_HIDUP: '1' };

/** Clear the dry-run flag the test runner sets, for the tests in this block only. */
function tanpaKering(): void {
  beforeEach(() => {
    vi.stubEnv('SELARAS_KERING', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
}

function kodPagar(f: () => unknown): string | undefined {
  try {
    f();
  } catch (e) {
    if (e instanceof PagarKunciError) return e.kod;
    throw e;
  }
  return undefined;
}

function rantaian(kod: string | null): Rantaian {
  return { ...loadRantaian(), kod_atribusi: kod, dompet_ejen: akaun.address };
}

/** A fake node: answers what viem asks before sending and records every raw transaction. */
function rpcPalsu() {
  const panggilan: string[] = [];
  const mentah: Hex[] = [];
  const angkut = custom({
    async request({ method, params }: { method: string; params?: unknown[] }) {
      panggilan.push(method);
      switch (method) {
        case 'eth_chainId':
          return '0xa4ec';
        case 'eth_getTransactionCount':
          return '0x0';
        case 'eth_estimateGas':
          return '0x30000';
        case 'eth_gasPrice':
        case 'eth_maxPriorityFeePerGas':
          return '0x3b9aca00';
        case 'eth_getBlockByNumber':
          return { number: '0x1', baseFeePerGas: '0x3b9aca00', timestamp: '0x1', transactions: [] };
        case 'eth_sendRawTransaction': {
          const raw = (params as Hex[])[0] as Hex;
          mentah.push(raw);
          return `0x${'ab'.repeat(32)}`;
        }
        default:
          throw new Error(`fake node: ${method} not handled`);
      }
    },
  }, { retryCount: 0 });
  return { angkut, panggilan, mentah };
}

function dataTx(raw: Hex | undefined): Hex {
  if (!raw) throw new Error('no transaction was sent');
  const tx = parseTransaction(raw);
  return (tx.data ?? '0x') as Hex;
}

describe('chain client', () => {
  tanpaKering();

  it('refuses to build a sending client without the attribution tag, before any RPC call', () => {
    const rpc = rpcPalsu();
    for (const kod of [null, '   ']) {
      expect(() => bukaDompet(rantaian(kod), akaun, rpc.angkut, HIDUP)).toThrowError(RantaianError);
    }
    expect(rpc.panggilan).toEqual([]);
  });

  it('tags a plain value-0 transaction with our code', async () => {
    const rpc = rpcPalsu();
    const w = bukaDompet(rantaian(KOD), akaun, rpc.angkut, HIDUP);
    await w.sendTransaction({ to: akaun.address, value: 0n });
    const data = dataTx(rpc.mentah[0]);
    expect(data.toLowerCase().endsWith(toDataSuffix(KOD).slice(2).toLowerCase())).toBe(true);
    expect(fromDataSuffix(data)?.codes).toEqual([KOD]);
  });

  it('tags the ERC-8004 register call and keeps its selector', async () => {
    const rpc = rpcPalsu();
    const r = rantaian(KOD);
    const w = bukaDompet(r, akaun, rpc.angkut, HIDUP);
    await w.writeContract({ address: getAddress(r.registri_identiti), abi: ABI_REGISTRI, functionName: 'register', args: ['https://example.test/agent.json'] });
    const data = dataTx(rpc.mentah[0]);
    expect(data.slice(0, 10)).toBe('0xf2c298be');
    expect(fromDataSuffix(data)?.codes).toEqual([KOD]);
  });

  it('refuses a mainnet sending client without SELARAS_HIDUP=1, before any RPC call', () => {
    const rpc = rpcPalsu();
    expect(kodPagar(() => bukaDompet(rantaian(KOD), akaun, rpc.angkut, {}))).toBe('hidup_perlu');
    expect(kodPagar(() => bukaDompet(rantaian(KOD), akaun, rpc.angkut, { SELARAS_HIDUP: 'true' }))).toBe('hidup_perlu');
    expect(rpc.panggilan).toEqual([]);
  });

  it('refuses while dry run is set, even with SELARAS_HIDUP=1, before any RPC call', () => {
    const rpc = rpcPalsu();
    expect(kodPagar(() => bukaDompet(rantaian(KOD), akaun, rpc.angkut, { ...HIDUP, SELARAS_KERING: '1' }))).toBe('kering');
    vi.stubEnv('SELARAS_KERING', '1');
    expect(kodPagar(() => bukaDompet(rantaian(KOD), akaun, rpc.angkut, HIDUP))).toBe('kering');
    expect(rpc.panggilan).toEqual([]);
  });

  it('is the only place that builds a signing client or adds the tag', () => {
    const fail: string[] = [];
    const jalan = (d: string): void => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) jalan(p);
        else if (p.endsWith('.ts')) fail.push(p);
      }
    };
    jalan(path.join(REPO_ROOT, 'src'));
    const rel = (p: string) => path.relative(REPO_ROOT, p);
    const pelaku = fail.filter((p) => /createWalletClient|withAttribution|sendRawTransaction|signTransaction/.test(readFileSync(p, 'utf8')));
    expect(pelaku.map(rel)).toEqual([path.join('src', 'rantaian', 'klien.ts')]);
    const akaunKunci = fail.filter((p) => /privateKeyToAccount|mnemonicToAccount|hdKeyToAccount|laluan_kunci\b|bukaDompet\(/.test(readFileSync(p, 'utf8')));
    expect(akaunKunci.map(rel).sort()).toEqual(
      [path.join('src', 'config.ts'), path.join('src', 'rantaian', 'klien.ts'), path.join('src', 'rantaian', 'tandatangan.ts')].sort(),
    );
  });
});

function logDaftar(r: Rantaian, id: bigint, pemilik: `0x${string}`, alamat = r.registri_identiti): Log {
  return {
    address: alamat as `0x${string}`,
    topics: encodeEventTopics({ abi: ABI_REGISTRI, eventName: 'Registered', args: { agentId: id, owner: pemilik } }) as [Hex, ...Hex[]],
    data: encodeAbiParameters([{ type: 'string' }], ['https://example.test/agent.json']),
  } as Log;
}

describe('ERC-8004 identity', () => {
  const r = rantaian(KOD);
  const lain = privateKeyToAccount(generatePrivateKey()).address;

  it('reads the id from the Registered event for the agent wallet only', () => {
    expect(idDariResit([logDaftar(r, 77n, lain), logDaftar(r, 9n, akaun.address, lain), logDaftar(r, 10237n, akaun.address)], r)).toBe(10237);
    expect(() => idDariResit([logDaftar(r, 5n, lain)], r)).toThrowError(RantaianError);
  });

  it('registers through the given client and returns hash + id', async () => {
    const dihantar: unknown[] = [];
    const hasil = await daftar(
      { writeContract: async (a) => (dihantar.push(a), `0x${'cd'.repeat(32)}`) },
      { waitForTransactionReceipt: async () => ({ status: 'success', logs: [logDaftar(r, 42n, akaun.address)] }) },
      r,
      'https://example.test/agent.json',
    );
    expect(hasil.id).toBe(42);
    expect(dihantar).toHaveLength(1);
  });

  it('writes a registration file whose registrations point back at the id', () => {
    const kad = loadKad();
    expect(kadEjen(kad, { ...r, id_ejen: null }).registrations).toEqual([]);
    const k = kadEjen(kad, { ...r, id_ejen: 42 });
    expect(k.registrations).toEqual([{ agentId: 42, agentRegistry: `eip155:42220:${getAddress(r.registri_identiti)}` }]);
    expect(k.type).toMatch(/eip-8004#registration-v1$/);
    expect(kad.uri_kad).toMatch(/\/agent\.json$/);
  });
});

describe('work receipts (K31 + R9)', () => {
  tanpaKering();

  const rekod = { id: 'k1', laman: 'kedai', slot: 'notice', sah: true, nilai: { b: 1, a: 2 } };

  it('hashes a canonical record: key order does not change the hash', () => {
    const terbalik = { sah: true, slot: 'notice', laman: 'kedai', id: 'k1', nilai: { a: 2, b: 1 } };
    expect(kanun(rekod)).toBe(kanun(terbalik));
    expect(cincangKerja(rekod)).toBe(cincangKerja(terbalik));
    expect(cincangKerja({ ...rekod, slot: 'closures' })).not.toBe(cincangKerja(rekod));
  });

  it('refuses receipts for the sample site and for unverified work, before sending', async () => {
    const rpc = rpcPalsu();
    const w = bukaDompet(rantaian(KOD), akaun, rpc.angkut, HIDUP);
    await expect(hantarResit(w, rantaian(KOD), { ...rekod, laman: 'contoh' }, { id: 'contoh', jenis: 'contoh' })).rejects.toThrowError(RantaianError);
    await expect(hantarResit(w, rantaian(KOD), { ...rekod, sah: false }, { id: 'kedai', jenis: 'payload3-global' })).rejects.toThrowError(/verified/);
    await expect(hantarResit(w, rantaian(KOD), rekod, { id: 'lain', jenis: 'payload3-global' })).rejects.toThrowError(RantaianError);
    expect(rpc.mentah).toEqual([]);
  });

  it('sends value 0 to itself with the record hash followed by our tag', async () => {
    const rpc = rpcPalsu();
    const r = rantaian(KOD);
    const { cincang } = await hantarResit(bukaDompet(r, akaun, rpc.angkut, HIDUP), r, rekod, { id: 'kedai', jenis: 'payload3-global' });
    const raw = rpc.mentah[0];
    if (!raw) throw new Error('nothing sent');
    const tx = parseTransaction(raw);
    expect(tx.to?.toLowerCase()).toBe(akaun.address.toLowerCase());
    expect(tx.value ?? 0n).toBe(0n);
    expect(tx.data?.startsWith(cincang)).toBe(true);
    expect(fromDataSuffix(tx.data as Hex)?.codes).toEqual([KOD]);
  });
});
