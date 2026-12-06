import { afterEach, describe, expect, it, vi } from 'vitest';
import { bacaanUji } from '../src/cli.js';
import { REPO_ROOT, loadSumber } from '../src/config.js';

afterEach(() => vi.restoreAllMocks());

describe('read-test --sandbox --smoke and the live catalogue', () => {
  it('does not call a route the catalogue marks unavailable, and says why', async () => {
    const ambil = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no network in this test'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const tanya: string[] = [];
    const rc = await bacaanUji(['--sandbox', '--smoke'], REPO_ROOT, async (id) => {
      tanya.push(id);
      return false;
    });
    expect(rc).toBe(1);
    expect(ambil).not.toHaveBeenCalled();
    expect(tanya).toEqual([loadSumber(REPO_ROOT).uji_sandbox?.id]);
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({ jenis: null, hash: null, kod: 'available_false' });
  });

  it('keeps the smoke route on a priced source the config already knows', () => {
    const s = loadSumber(REPO_ROOT);
    const uji = s.uji_sandbox;
    expect(uji).toBeDefined();
    const sama = s.sumber.find((x) => x.id === uji?.id);
    expect(sama?.laluan).toBe(uji?.laluan);
    expect(uji?.harga_maks).toBeLessThanOrEqual(sama?.harga_maks ?? 0);
  });
});
