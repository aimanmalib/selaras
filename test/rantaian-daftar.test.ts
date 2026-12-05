// `selaras daftar` refuses before the key is read, and `verify` PASSes a fixture registration + x402 payment while each
// mutant (wrong owner, tag removed, wrong facilitator, wrong id) FAILs with a non-zero exit.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getAddress, type Hash, type Hex, type Log } from 'viem';
import { afterEach, describe, expect, it } from 'vitest';
import { REPO_ROOT, loadRantaian, type Rantaian } from '../src/config.js';
import { arahanDaftar, RC_DITOLAK, type DepDaftar } from '../src/rantaian/daftar-arahan.js';
import { cetak, sahkan, type Nod, type TxBukti } from '../src/rantaian/sahkan.js';

interface TxFixture {
  from: string;
  to: string;
  input: Hex;
  status: 'success' | 'reverted';
  logs: Log[];
}
interface Fixture {
  rantaian: Partial<Rantaian>;
  transaksi: TxBukti[];
  pemilik: `0x${string}`;
  rantai: Record<string, TxFixture>;
}

const FIX = JSON.parse(readFileSync(path.join(REPO_ROOT, 'test/fixtures/rantaian/resit-lulus.json'), 'utf8')) as Fixture;
const salin = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
function tx(f: Fixture, h: string): TxFixture {
  const t = f.rantai[h];
  if (!t) throw new Error(`fixture has no transaction ${h}`);
  return t;
}

function nod(f: Fixture): Nod {
  return {
    async getTransaction({ hash }) {
      const t = f.rantai[hash];
      return t ? { input: t.input, to: t.to, from: t.from } : null;
    },
    async getTransactionReceipt({ hash }) {
      const t = f.rantai[hash];
      return t ? { status: t.status, logs: t.logs } : null;
    },
    async readContract() {
      return f.pemilik;
    },
  } as Nod;
}

async function jalan(f: Fixture): Promise<{ rc: number; baris: string[] }> {
  const r = { ...loadRantaian(), ...f.rantaian } as Rantaian;
  const baris: string[] = [];
  const rc = cetak(await sahkan(r, f.transaksi, [nod(f)]), (s) => baris.push(s));
  return { rc, baris };
}

const [HD, HB] = FIX.transaksi.map((t) => t.hash) as [Hash, Hash];

describe('verify against the fixture receipts', () => {
  it('PASSes every line of a correct registration and facilitator-sent payment', async () => {
    const { rc, baris } = await jalan(salin(FIX));
    expect(rc).toBe(0);
    expect(baris.every((l) => l.startsWith('PASS'))).toBe(true);
    expect(baris.some((l) => /Registered id 1234 = id_ejen/.test(l))).toBe(true);
    expect(baris.some((l) => /= x402 facilitator/.test(l))).toBe(true);
  });

  const mutan: [string, (f: Fixture) => void, RegExp][] = [
    ['the registry owner is another wallet', (f) => (f.pemilik = getAddress(`0x${'c3'.repeat(20)}`)), /^FAIL identity/],
    ['the tag is removed from the registration', (f) => (tx(f, HD).input = '0xf2c298be'), /^FAIL daftar .*attribution/],
    ['the payment was sent by another address', (f) => (tx(f, HB).from = `0x${'e4'.repeat(20)}`), /^FAIL bayar .*sent by/],
    ['config holds another id', (f) => (f.rantaian.id_ejen = 99), /^FAIL daftar .*Registered id 1234/],
  ];
  for (const [nama, ubah, mahu] of mutan) {
    it(`FAILs (exit 1) when ${nama}`, async () => {
      const f = salin(FIX);
      ubah(f);
      const { rc, baris } = await jalan(f);
      expect(rc).toBe(1);
      expect(baris.some((l) => mahu.test(l))).toBe(true);
    });
  }
});

describe('selaras daftar', () => {
  let root = '';
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = '';
  });

  function sedia(over: Partial<Rantaian>): void {
    root = mkdtempSync(path.join(os.tmpdir(), 'selaras-daftar-'));
    cpSync(path.join(REPO_ROOT, 'config'), path.join(root, 'config'), { recursive: true });
    const p = path.join(root, 'config/rantaian.json');
    writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), ...over }, null, 2));
  }

  function dep(status: Record<string, number> = {}) {
    const panggil = { anggar: 0, hantar: 0 };
    const keluar: string[] = [];
    const d: DepDaftar = {
      root,
      semakUrl: async (u) => status[u] ?? 200,
      anggar: async () => (panggil.anggar++, 123456n),
      hantar: async () => (panggil.hantar++, { hash: HD, id: 1234 }),
      log: (s) => keluar.push(s),
      ralat: (s) => keluar.push(s),
    };
    return { d, panggil, keluar };
  }

  it('refuses --kering with no attribution tag and never reaches the estimate or the key', async () => {
    sedia({ kod_atribusi: null, id_ejen: null });
    const { d, panggil, keluar } = dep();
    expect(await arahanDaftar(['--kering'], d)).toBe(RC_DITOLAK);
    expect(panggil).toEqual({ anggar: 0, hantar: 0 });
    expect(keluar.join()).toMatch(/attribution tag/);
  });

  it('refuses a live run when the card image does not answer 200', async () => {
    sedia({ kod_atribusi: 'celo_ujian1', id_ejen: null });
    const imej = JSON.parse(readFileSync(path.join(root, 'config/ejen.json'), 'utf8')).imej as string;
    const { d, panggil } = dep({ [imej]: 404 });
    expect(await arahanDaftar([], d)).toBe(RC_DITOLAK);
    expect(panggil.hantar).toBe(0);
  });

  it('--kering estimates and sends nothing; a live run records the id and the hash', async () => {
    sedia({ kod_atribusi: 'celo_ujian1', id_ejen: null });
    const a = dep();
    expect(await arahanDaftar(['--kering'], a.d)).toBe(0);
    expect(a.panggil).toEqual({ anggar: 1, hantar: 0 });
    expect(JSON.parse(a.keluar[0] ?? '{}')).toMatchObject({ kering: true, gas: '123456', dihantar: false });

    const b = dep();
    expect(await arahanDaftar([], b.d)).toBe(0);
    expect(JSON.parse(readFileSync(path.join(root, 'config/rantaian.json'), 'utf8')).id_ejen).toBe(1234);
    const bukti = JSON.parse(readFileSync(path.join(root, 'docs/proof/rantaian.json'), 'utf8')) as { transaksi: TxBukti[] };
    expect(bukti.transaksi).toEqual([{ hash: HD, jenis: 'daftar', dompet: 'ejen' }]);

    const c = dep();
    expect(await arahanDaftar([], c.d)).toBe(0);
    expect(c.panggil.hantar).toBe(0);
  });
});
