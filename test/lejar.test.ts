// Ledger (PRD 5.5): append-only JSONL, and a filter that refuses any line carrying a credential.
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LejarError, baca, baris, rahsiaEnv, tambah, tapis } from '../src/lejar/lejar.js';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const folder = (): string => {
  const d = mkdtempSync(path.join(tmpdir(), 'selaras-lejar-'));
  dirs.push(d);
  return d;
};
const KINI = new Date('2026-12-04T03:00:00Z');

describe('ledger', () => {
  it('appends one JSON line per entry into a file per UTC day and reads them back', () => {
    const d = folder();
    tambah(d, baris('bayar', 'l1', 'contoh', { dompet: 'B', token: 'USDC', hash: '0x1' }, KINI));
    tambah(d, baris('ralat', 'l1', 'contoh', { kod: 'x' }, KINI));
    const isi = readFileSync(path.join(d, '2026-12-04.jsonl'), 'utf8').trim().split('\n');
    expect(isi).toHaveLength(2);
    expect(baca(d).map((b) => b.jenis)).toEqual(['bayar', 'ralat']);
    expect(baca(path.join(d, 'tiada'))).toEqual([]);
  });

  it('skips a torn last line instead of failing', () => {
    const d = folder();
    writeFileSync(path.join(d, '2026-12-04.jsonl'), '{"jenis":"bayar","masa":"x"}\n{"jenis":"ba');
    expect(baca(d)).toHaveLength(1);
  });

  it('refuses credential fields, bearer values and known secret values, naming the field not the value', () => {
    const asas = baris('bayar', 'l1', 'contoh', {}, KINI);
    expect(() => tapis({ ...asas, authorization: 'x' })).toThrow(LejarError);
    expect(() => tapis({ ...asas, badan: { headers: { Cookie: 'a=b' } } })).toThrow(/Cookie/);
    expect(() => tapis({ ...asas, nota: 'Bearer abcdef123' })).toThrow(/credential/);
    try {
      tapis({ ...asas, nota: 'x av_live_rahsia_sekali y' }, ['av_live_rahsia_sekali']);
      expect.unreachable();
    } catch (e) {
      expect(String(e)).not.toContain('av_live_rahsia_sekali');
    }
    expect(() => tapis({ ...asas, jenis: 'lain' as 'bayar' })).toThrow(/unknown line type/);
    expect(tapis({ ...asas, token: 'USDT', hash: `0x${'a'.repeat(64)}` }).token).toBe('USDT');
  });

  it('does not write a refused line at all', () => {
    const d = folder();
    expect(() => tambah(d, baris('bayar', 'l1', 'contoh', { api_key: 'k' }, KINI))).toThrow(LejarError);
    expect(baca(d)).toEqual([]);
  });

  it('collects secret values from named environment variables', () => {
    expect(rahsiaEnv({ AV_KEY: 'panjang-rahsia', PENDEK: 'abc' }, ['AV_KEY', 'PENDEK', 'TIADA'])).toEqual(['panjang-rahsia']);
  });
});
