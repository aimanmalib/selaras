// The scheduled run (`larian --semua`, PRD K23): waits honestly while the vault or payment is missing, honours the
// owner's stop switch first, and hands a ready site to the run.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadRantaian, mayTransact } from '../src/config.js';
import { KOD_HENTI } from '../src/dasar/pintu.js';
import { jalanSemua, prasyarat, senaraiLaman } from '../src/ejen/jalan.js';
import type { Bergantung } from '../src/ejen/larian.js';

const folder: string[] = [];
afterEach(() => {
  for (const f of folder.splice(0)) rmSync(f, { recursive: true, force: true });
});
function henti(ada: boolean): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'selaras-jalan-'));
  folder.push(dir);
  const f = path.join(dir, 'henti');
  if (ada) writeFileSync(f, '');
  return f;
}
const kini = () => new Date('2026-12-04T01:10:00Z');

describe('larian --semua', () => {
  it('lists every site config, in a fixed order', () => {
    const s = senaraiLaman();
    expect(s).toContain('contoh');
    expect([...s].sort()).toEqual(s);
  });

  it('without a vault backend or payment credentials, every site waits and nothing runs', async () => {
    const h = await jalanSemua({ env: { PERANAN_HENTI: henti(false) }, kini });
    expect(h.rc).toBe(0);
    for (const l of h.laman) expect(l).toMatchObject({ rc: 0, perlu: ['peti', 'bayar'], jenis: [] });
  });

  it('wallet A credentials clear the payment wait; wallet B needs the attribution tag as well', () => {
    expect(prasyarat({ env: { SELF_AGENT_PAY_API_KEY: 'k', SELARAS_AV_WALLET: 'w' } })).toEqual(['peti']);
    const b = prasyarat({ env: { SELARAS_BUY_BIN: '/x/buy' } });
    expect(b.includes('bayar')).toBe(!mayTransact(loadRantaian()));
  });

  it('the stop switch holds every site before anything else, with the stop exit code', async () => {
    let dibina = 0;
    const bina = (): Bergantung => {
      dibina += 1;
      throw new Error('must not build a run while stopped');
    };
    const h = await jalanSemua({ env: { PERANAN_HENTI: henti(true), SELF_AGENT_PAY_API_KEY: 'k', SELARAS_AV_WALLET: 'w' }, kini, bina });
    expect(h.rc).toBe(KOD_HENTI);
    expect(dibina).toBe(0);
    for (const l of h.laman) expect(l.jenis).toEqual(['ditahan']);
  });

  it('a ready site is handed to the run', async () => {
    let dibina = 0;
    const lejar: unknown[] = [];
    const bina = (laman: Bergantung['laman']): Bergantung => {
      dibina += 1;
      // The run's first step checks the stop marker; pointing it at an existing file ends the run there.
      return { laman, kini, laluanHenti: henti(true), lejar: () => [], tulisLejar: (b: unknown) => lejar.push(b) } as unknown as Bergantung;
    };
    const h = await jalanSemua({ env: { PERANAN_HENTI: henti(false), SELF_AGENT_PAY_API_KEY: 'k', SELARAS_AV_WALLET: 'w' }, kini, bina });
    expect(dibina).toBe(senaraiLaman().length);
    expect(h.laman.every((l) => l.perlu.length === 0 && l.rc === KOD_HENTI && l.jenis.includes('ditahan'))).toBe(true);
    expect(lejar).toHaveLength(senaraiLaman().length);
  });
});
