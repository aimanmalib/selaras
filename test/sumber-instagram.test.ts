import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SumberError, bacaPos, dalamTempoh, ralatPembekal } from '../src/sumber/instagram.js';
import { checkSumber, loadSumber } from '../src/config.js';

function fixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`./fixtures/buy/${name}`, import.meta.url), 'utf8'));
}

describe('bacaPos', () => {
  it('keeps id, URL, time and caption only (K34)', () => {
    const r = bacaPos(fixture('instagram-posts-v1.json'));
    expect(r.lagi).toBe(true);
    expect(r.transaksi).toMatch(/^0x[0-9a-f]{64}$/);
    expect(r.pos).toHaveLength(3);
    for (const p of r.pos) expect(Object.keys(p).sort()).toEqual(['id', 'kapsyen', 'kod', 'masa', 'url']);
    expect(r.pos[0]).toMatchObject({
      kod: 'SynthPost003',
      url: 'https://www.instagram.com/p/SynthPost003/',
      masa: '2026-12-01T00:00:00.000Z',
    });
    expect(r.pos[1]?.kapsyen).toBe('');
  });

  it('refuses a provider error body instead of reading it as no posts', () => {
    expect(() => bacaPos(fixture('provider-error.json'))).toThrow(SumberError);
    expect(ralatPembekal(fixture('provider-error.json'))).toEqual({
      ralat: 'provider_error',
      bolehCubaSemula: true,
      bayaranSelesai: false,
    });
    expect(ralatPembekal(fixture('instagram-posts-v1.json'))).toBeNull();
  });

  it('refuses the profile answer, which carries no post list', () => {
    expect(() => bacaPos(fixture('instagram-profile.json'))).toThrow(/items/);
  });

  it('refuses items without a usable code or time', () => {
    const bad = (item: Record<string, unknown>) => ({ output: { items: [item] } });
    expect(() => bacaPos(bad({ id: '1', code: 'a/b', taken_at: 1 }))).toThrow(/code/);
    expect(() => bacaPos(bad({ id: '1', code: 'abc' }))).toThrow(/taken_at/);
    expect(() => bacaPos(bad({ id: '1', code: 'abc', taken_at: 1, caption: { text: 3 } }))).toThrow(/caption/);
  });
});

describe('dalamTempoh', () => {
  it('keeps posts inside the window, newest first', () => {
    const { pos } = bacaPos(fixture('instagram-posts-v1.json'));
    const kini = new Date('2026-12-02T10:30:00Z');
    expect(dalamTempoh(pos, kini, 60).map((p) => p.kod)).toEqual(['SynthPost003', 'SynthPost002']);
    expect(dalamTempoh([...pos].reverse(), kini, 120).map((p) => p.kod)).toEqual([
      'SynthPost003',
      'SynthPost002',
      'SynthPost001',
    ]);
    expect(dalamTempoh(pos, new Date('2026-11-01T00:00:00Z'), 60).map((p) => p.kod)).toEqual(['SynthPost001']);
  });
});

describe('quote fixture', () => {
  it('lists a Celo Sepolia offer beside the mainnet offers at the same price', () => {
    const q = fixture('quote-402.json') as { accepts: { network: string; maxAmountRequired: string }[] };
    const nets = q.accepts.map((a) => a.network);
    expect(nets).toContain('celo');
    expect(nets).toContain('celo-sepolia');
    expect(new Set(q.accepts.map((a) => a.maxAmountRequired)).size).toBe(1);
  });
});

describe('sumber.json', () => {
  it('names a gateway path and a price cap for every source', () => {
    const s = loadSumber();
    expect(s.sumber.length).toBeGreaterThan(0);
    for (const x of s.sumber) expect(x.laluan.startsWith('/v1/')).toBe(true);
    expect(Number.isInteger(s.tempoh_pos_hari)).toBe(true);
  });

  it('rejects a source without a path', () => {
    const base = { gerbang_buy: 'https://gateway.example', tempoh_pos_hari: 60 };
    expect(() => checkSumber({ ...base, sumber: [{ id: 'x', harga_maks: 0.005 }] })).toThrow(/laluan/);
    expect(() =>
      checkSumber({ ...base, tempoh_pos_hari: 0, sumber: [{ id: 'x', laluan: '/v1/x', harga_maks: 0.005 }] }),
    ).toThrow(/tempoh_pos_hari/);
  });
});
