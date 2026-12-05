// `npm run verify` logic (PRD §5.8) against fake nodes: PASS / FAIL / PENDING lines and a non-zero exit on FAIL.
import { toDataSuffix } from '@celo/attribution-tags';
import { encodeAbiParameters, encodeEventTopics, getAddress, parseUnits, type Hash, type Hex, type Log } from 'viem';
import { describe, expect, it } from 'vitest';
import { loadRantaian, type Rantaian } from '../src/config.js';
import { ABI_TOKEN } from '../src/rantaian/abi.js';
import { cetak, sahkan, type Nod, type TxBukti } from '../src/rantaian/sahkan.js';

const KOD = 'celo_ujian123';
const EJEN = getAddress(`0x${'a1'.repeat(20)}`);
const PETI = getAddress(`0x${'b2'.repeat(20)}`);
const H1 = `0x${'01'.repeat(32)}` as Hash;
const H2 = `0x${'02'.repeat(32)}` as Hash;

function r(over: Partial<Rantaian> = {}): Rantaian {
  return { ...loadRantaian(), kod_atribusi: KOD, dompet_ejen: EJEN, dompet_peti: PETI, id_ejen: 7, ...over };
}

function pindahan(rc: Rantaian, dari: string, ke: string, jumlah: string): Log {
  return {
    address: rc.usdt_kontrak as `0x${string}`,
    topics: encodeEventTopics({ abi: ABI_TOKEN, eventName: 'Transfer', args: { from: dari as `0x${string}`, to: ke as `0x${string}` } }) as [Hex, ...Hex[]],
    data: encodeAbiParameters([{ type: 'uint256' }], [parseUnits(jumlah, rc.usdt_perpuluhan)]),
  } as Log;
}

interface Dunia {
  pemilik?: `0x${string}`;
  tx?: Record<string, { input: Hex; status?: 'success' | 'reverted'; logs?: Log[] }>;
  kosong?: boolean;
}

/** A fake node. `kosong` = answers with empty receipts, like the nodes measured on 2 Dec. */
function nod(d: Dunia): Nod {
  return {
    async getTransaction({ hash }) {
      const t = d.tx?.[hash];
      return t ? { input: t.input, to: EJEN, from: loadRantaian().fasilitator_x402 } : null;
    },
    async getTransactionReceipt({ hash }) {
      const t = d.tx?.[hash];
      if (!t || d.kosong) return null;
      return { status: t.status ?? 'success', logs: t.logs ?? [] };
    },
    async readContract() {
      if (!d.pemilik) throw new Error('execution reverted');
      return d.pemilik;
    },
  } as Nod;
}

function teks(b: { ok: boolean | null; teks: string }[]): string[] {
  const out: string[] = [];
  cetak(b, (s) => out.push(s));
  return out;
}

describe('verify', () => {
  it('reports PENDING, not FAIL, before anything is registered or recorded', async () => {
    const b = await sahkan(r({ id_ejen: null }), [], [nod({})]);
    expect(teks(b).every((l) => l.startsWith('PENDING'))).toBe(true);
    expect(cetak(b, () => undefined)).toBe(0);
  });

  it('PASSes the identity owner and FAILs (exit 1) when the owner is another wallet', async () => {
    expect(teks(await sahkan(r(), [], [nod({ pemilik: EJEN })]))[0]).toMatch(/^PASS identity #7/);
    const salah = await sahkan(r(), [], [nod({ pemilik: PETI })]);
    expect(teks(salah)[0]).toMatch(/^FAIL identity #7/);
    expect(cetak(salah, () => undefined)).toBe(1);
  });

  it('tries the next node when the first returns an empty receipt or errors', async () => {
    const tx = { [H1]: { input: `0x${toDataSuffix(KOD).slice(2)}` as Hex } };
    const bukti: TxBukti[] = [{ hash: H1, jenis: 'resit', dompet: 'ejen' }];
    const satu = await sahkan(r(), bukti, [nod({ tx, kosong: true, pemilik: EJEN })]);
    expect(teks(satu).some((l) => /^FAIL resit .*no receipt/.test(l))).toBe(true);
    const dua = await sahkan(r(), bukti, [nod({ tx, kosong: true }), nod({ tx, pemilik: EJEN })]);
    expect(cetak(dua, () => undefined)).toBe(0);
    expect(teks(dua).filter((l) => l.startsWith('PASS'))).toHaveLength(3);
  });

  it('FAILs our own transaction when it carries no code or another code', async () => {
    const tanpa = { [H1]: { input: '0x' as Hex } };
    const lain = { [H1]: { input: toDataSuffix('celo_orang_lain') } };
    for (const tx of [tanpa, lain]) {
      const b = await sahkan(r(), [{ hash: H1, jenis: 'daftar', dompet: 'ejen' }], [nod({ tx, pemilik: EJEN })]);
      expect(teks(b).some((l) => /^FAIL daftar .*attribution/.test(l))).toBe(true);
    }
    const tiadaKod = await sahkan(r({ kod_atribusi: null }), [{ hash: H1, jenis: 'daftar', dompet: 'ejen' }], [nod({ tx: { [H1]: { input: toDataSuffix(KOD) } }, pemilik: EJEN })]);
    expect(cetak(tiadaKod, () => undefined)).toBe(1);
  });

  it('FAILs a reverted transaction', async () => {
    const b = await sahkan(r(), [{ hash: H1, jenis: 'resit', dompet: 'ejen' }], [nod({ tx: { [H1]: { input: toDataSuffix(KOD), status: 'reverted' } }, pemilik: EJEN })]);
    expect(teks(b).some((l) => /^FAIL resit .*reverted/.test(l))).toBe(true);
  });

  it('checks a payment is a transfer of the recorded amount from wallet A or B to the buy recipient', async () => {
    const rc = r();
    const bayarA = { [H2]: { input: '0x' as Hex, logs: [pindahan(rc, PETI, rc.penerima_buy, '0.005')] } };
    const ok = await sahkan(rc, [{ hash: H2, jenis: 'bayar', dompet: 'A', jumlah: '0.005' }], [nod({ tx: bayarA, pemilik: EJEN })]);
    expect(cetak(ok, () => undefined)).toBe(0);
    for (const salah of [
      { dompet: 'A' as const, jumlah: '0.007' },
      { dompet: 'B' as const, jumlah: '0.005' },
    ]) {
      const b = await sahkan(rc, [{ hash: H2, jenis: 'bayar', ...salah }], [nod({ tx: bayarA, pemilik: EJEN })]);
      expect(teks(b).some((l) => /^FAIL bayar .*not found/.test(l))).toBe(true);
    }
    const keLain = { [H2]: { input: '0x' as Hex, logs: [pindahan(rc, EJEN, PETI, '0.005')] } };
    const b = await sahkan(rc, [{ hash: H2, jenis: 'bayar', dompet: 'B', jumlah: '0.005' }], [nod({ tx: keLain, pemilik: EJEN })]);
    expect(cetak(b, () => undefined)).toBe(1);
  });
});
