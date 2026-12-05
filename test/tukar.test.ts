// CELO → USD₮ swap plan and send order (decision 0018). The quoter and the wallet are fakes; nothing is signed.
import { describe, expect, it } from 'vitest';
import { checkTukar, laksanaTukar, loadTukar, rancangTukar, type DompetTukar, type PembacaPetik } from '../src/rantaian/tukar.js';
import { rantaian } from './bayar-uji.js';

// Frozen shape of config/tukar.json (addresses are fixture values).
const t = checkTukar({
  kilang: '0x0000000000000000000000000000000000000001',
  penghala: '0x0000000000000000000000000000000000000002',
  pemetik: '0x0000000000000000000000000000000000000003',
  token_masuk: '0x0000000000000000000000000000000000000004',
  jumlah_masuk: '0.25',
  yuran: [100, 500, 3000],
  gelincir_bps: 100,
});
const r = rantaian(null);

const pemetik = (jawapan: Record<number, bigint | null>): PembacaPetik => ({
  simulateContract: async (a) => {
    const v = jawapan[a.args[0].fee];
    if (v === null || v === undefined) throw new Error('SPL');
    return { result: [v, 0n, 0, 0n] as const };
  },
});

describe('swap plan', () => {
  it('asks every tier, keeps the best and sets the minimum out from the slippage rule', async () => {
    const p = await rancangTukar(t, r, pemetik({ 100: 11_344n, 500: 12_300n, 3000: null }));
    expect(p.yuran).toBe(500);
    expect(p.masuk).toBe(250_000_000_000_000_000n);
    expect(p.keluarMin).toBe(12_177n);
    expect(p.petikan.map((x) => [x.yuran, x.keluar === null])).toEqual([[100, false], [500, false], [3000, true]]);
  });

  it('refuses when no tier quotes', async () => {
    await expect(rancangTukar(t, r, pemetik({}))).rejects.toThrow('no fee tier');
  });

  it('sends approve, waits for it, then the swap to the agent EOA with the minimum out', async () => {
    const jejak: string[] = [];
    const dompet: DompetTukar = {
      writeContract: async (a) => {
        jejak.push(a.functionName);
        if (a.functionName === 'exactInputSingle') expect(a.args[0]).toMatchObject({ recipient: r.dompet_ejen, amountOutMinimum: 99n, fee: 500 });
        return `0x${(jejak.length === 1 ? 'aa' : 'bb').repeat(32)}`;
      },
    };
    const h = await laksanaTukar(t, r, { yuran: 500, masuk: 1n, keluar: 100n, keluarMin: 99n, petikan: [] }, dompet, async () => {
      jejak.push('tunggu');
    });
    expect(jejak).toEqual(['approve', 'tunggu', 'exactInputSingle']);
    expect(h.tukar.startsWith('0xbb')).toBe(true);
  });

  it('checks the config shape, and the live file passes it', () => {
    expect(() => checkTukar({ ...t, yuran: [123] })).toThrow();
    expect(() => checkTukar({ ...t, gelincir_bps: 0 })).toThrow();
    expect(() => checkTukar({ ...t, penghala: 'x' })).toThrow();
    expect(loadTukar().yuran.length).toBeGreaterThan(0);
  });
});
