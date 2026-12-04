// The one key loader (decision 0014): dry run refuses before any file is read, mainnet needs SELARAS_HIDUP=1,
// and under the test runner a key is only read from the temp folder. Keys here are generated per run and written
// to a fresh temp folder; the fake node records every RPC method, so nothing reaches a network.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fromDataSuffix } from '@celo/attribution-tags';
import { custom, parseTransaction, type Hex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { loadRantaian, type Rantaian } from '../src/config.js';
import { PagarKunciError, bukaPenandatangan, kunciEjenUntukImportBuy, muatAkaunEjen } from '../src/rantaian/tandatangan.js';

const KOD = 'celo_ujian123';
const HIDUP = { SELARAS_HIDUP: '1' };
const kunci = generatePrivateKey();
const akaun = privateKeyToAccount(kunci);
const folder = mkdtempSync(path.join(os.tmpdir(), 'selaras-kunci-'));
const laluan = path.join(folder, 'ejen.key');
writeFileSync(laluan, `${kunci}\n`, { mode: 0o600 });
const BUKAN_TMP = '/home/x/.config/selaras/ejen.key';

afterAll(() => rmSync(folder, { recursive: true, force: true }));
afterEach(() => {
  vi.unstubAllEnvs();
});

function rantaian(over: Partial<Rantaian> = {}): Rantaian {
  return { ...loadRantaian(), kod_atribusi: KOD, dompet_ejen: akaun.address, ...over };
}

/** Counts reads and hands back the generated key, whatever path it is given. */
function pengintip(isi: string = kunci) {
  const dibaca: string[] = [];
  return { dibaca, baca: (p: string) => (dibaca.push(p), isi) };
}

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
        case 'eth_sendRawTransaction':
          mentah.push((params as Hex[])[0] as Hex);
          return `0x${'ab'.repeat(32)}`;
        default:
          throw new Error(`fake node: ${method} not handled`);
      }
    },
  }, { retryCount: 0 });
  return { angkut, panggilan, mentah };
}

function ralat(f: () => unknown): PagarKunciError {
  try {
    f();
  } catch (e) {
    if (e instanceof PagarKunciError) return e;
    throw e;
  }
  throw new Error('expected a PagarKunciError, nothing was thrown');
}

describe('key guard: dry run and live switch', () => {
  it('refuses under the dry-run flag the test runner sets, even with SELARAS_HIDUP=1 injected, before reading', () => {
    const s = pengintip();
    expect(ralat(() => muatAkaunEjen(rantaian(), { env: HIDUP, laluan, baca: s.baca })).kod).toBe('kering');
    expect(ralat(() => kunciEjenUntukImportBuy(rantaian(), { env: HIDUP, laluan, baca: s.baca })).kod).toBe('kering');
    expect(s.dibaca).toEqual([]);
  });

  it('refuses mainnet without SELARAS_HIDUP=1, before reading', () => {
    vi.stubEnv('SELARAS_KERING', '');
    const s = pengintip();
    expect(ralat(() => muatAkaunEjen(rantaian(), { env: {}, laluan, baca: s.baca })).kod).toBe('hidup_perlu');
    expect(ralat(() => muatAkaunEjen(rantaian(), { env: { SELARAS_HIDUP: 'yes' }, laluan, baca: s.baca })).kod).toBe('hidup_perlu');
    expect(s.dibaca).toEqual([]);
  });

  it('refuses a key path outside the temp folder under the test runner, before reading', () => {
    vi.stubEnv('SELARAS_KERING', '');
    const s = pengintip();
    for (const p of [BUKAN_TMP, path.join(os.tmpdir(), '..', 'home', 'ejen.key')]) {
      expect(ralat(() => muatAkaunEjen(rantaian(), { env: HIDUP, laluan: p, baca: s.baca })).kod).toBe('ujian_kunci_sebenar');
    }
    expect(s.dibaca).toEqual([]);
  });

  it('with the default path (the real key), refuses in dry run and outside the temp folder; nothing is read', () => {
    expect(ralat(() => muatAkaunEjen(rantaian())).kod).toBe('kering');
    vi.stubEnv('SELARAS_KERING', '');
    expect(ralat(() => muatAkaunEjen(rantaian())).kod).toBe('hidup_perlu');
    expect(ralat(() => muatAkaunEjen(rantaian(), { env: HIDUP })).kod).toBe('ujian_kunci_sebenar');
  });

  it('opens a temp key with SELARAS_HIDUP=1 and dry run cleared', () => {
    vi.stubEnv('SELARAS_KERING', '');
    const s = pengintip();
    expect(muatAkaunEjen(rantaian(), { env: HIDUP, laluan, baca: s.baca }).address).toBe(akaun.address);
    expect(s.dibaca).toEqual([laluan]);
    expect(muatAkaunEjen(rantaian(), { env: HIDUP, laluan }).address).toBe(akaun.address);
    expect(kunciEjenUntukImportBuy(rantaian(), { env: HIDUP, laluan })).toBe(kunci);
  });
});

describe('key guard: file checks', () => {
  it('refuses a malformed key or one for another wallet, without echoing the key', () => {
    vi.stubEnv('SELARAS_KERING', '');
    const rosak = ralat(() => muatAkaunEjen(rantaian(), { env: HIDUP, laluan, baca: pengintip(`${kunci.slice(0, 40)}zz`).baca }));
    expect(rosak.kod).toBe('kunci_rosak');
    expect(rosak.message).not.toContain(kunci.slice(2, 40));
    const lain = privateKeyToAccount(generatePrivateKey()).address;
    const salah = ralat(() => muatAkaunEjen(rantaian({ dompet_ejen: lain }), { env: HIDUP, laluan }));
    expect(salah.kod).toBe('kunci_salah_alamat');
    expect(salah.message).toContain(akaun.address);
    expect(salah.message.toLowerCase()).not.toContain(kunci.slice(2).toLowerCase());
  });
});

describe('guarded signer', () => {
  it('without SELARAS_HIDUP=1 refuses with no RPC call', () => {
    vi.stubEnv('SELARAS_KERING', '');
    const rpc = rpcPalsu();
    expect(ralat(() => bukaPenandatangan(rantaian(), { env: {}, laluan, angkut: rpc.angkut })).kod).toBe('hidup_perlu');
    expect(rpc.panggilan).toEqual([]);
  });

  it('with SELARAS_HIDUP=1 and the tag sends one tagged transaction', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const rpc = rpcPalsu();
    const w = bukaPenandatangan(rantaian(), { env: HIDUP, laluan, angkut: rpc.angkut });
    await w.sendTransaction({ to: akaun.address, value: 0n });
    expect(rpc.panggilan.filter((m) => m === 'eth_sendRawTransaction')).toHaveLength(1);
    const raw = rpc.mentah[0];
    if (!raw) throw new Error('nothing sent');
    expect(fromDataSuffix(parseTransaction(raw).data as Hex)?.codes).toEqual([KOD]);
  });
});
