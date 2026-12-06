import { describe, expect, it } from 'vitest';
import type { Baris } from '../src/lejar/lejar.js';
import type { PanduLaman } from '../src/laman/pandu-jenis.js';
import { hariTanpaNotis, langkahManual, markdownKeputusan, selaPosKeLaman, ujianDariVitest } from '../src/lejar/keputusan.js';

const pandu: PanduLaman = {
  asas: 'https://kedai.test',
  log_masuk: { laluan: '/admin/login', emel: '#e', kunci: '#k', hantar: '#h' },
  tanda_masuk: '#in',
  tab: '#tab',
  medan: { notice: { ms: { laluan: '/admin', pemilih: '#ms' }, en: { laluan: '/admin', pemilih: '#en' } } },
  simpan: '#save',
  tanda_berjaya: '#ok',
  api_awam: '/api/x',
};

const b = (jenis: Baris['jenis'], id: string, masa: string, laman: string, medan: Record<string, unknown>): Baris =>
  ({ jenis, id, masa, laman, larian: 'r1', ...medan }) as Baris;

function jalur(laman: string, extra: Record<string, unknown> = {}): Baris[] {
  return [
    b('pos', 'p-row', '2026-12-06T01:00:00.000Z', laman, { pos: 'ig1', masa_pos: '2026-12-06T00:00:00.000Z', ...extra }),
    b('cadangan', 'c1', '2026-12-06T01:00:01.000Z', laman, { sumber: 'ig1', ...extra }),
    b('sah', 's1', '2026-12-06T02:30:00.000Z', laman, { kerja: 'c1', ...extra }),
  ];
}

describe('test results from the ledger', () => {
  it('joins post → proposal → verified change and counts minutes', () => {
    expect(selaPosKeLaman(jalur('kedai'), new Set(['contoh']))).toEqual([
      { kerja: 'c1', laman: 'kedai', masa_pos: '2026-12-06T00:00:00.000Z', masa_sah: '2026-12-06T02:30:00.000Z', minit: 150 },
    ]);
  });

  it('leaves out demo-shop and sandbox rows', () => {
    expect(selaPosKeLaman(jalur('contoh'), new Set(['contoh']))).toEqual([]);
    expect(selaPosKeLaman(jalur('kedai', { sandbox: true }), new Set())).toEqual([]);
  });

  it('counts a mainnet payment made for the demo shop, but not a sandbox or testnet one', () => {
    const hash = { hash: '0x' + 'a'.repeat(64) };
    const baris = [
      b('bayar', 'b1', '2026-12-06T09:21:19.961Z', 'contoh', { rangkaian: 'celo', sandbox: false, ...hash }),
      b('bayar', 'b2', '2026-12-06T08:30:00.000Z', 'contoh', { rangkaian: 'celo-sepolia', sandbox: true, ...hash }),
      b('bayar', 'b3', '2026-12-06T08:31:00.000Z', 'kedai', { rangkaian: 'celo-sepolia', sandbox: false, ...hash }),
      b('ditolak-had', 'd1', '2026-12-06T09:30:00.000Z', 'contoh', { rangkaian: 'celo', sandbox: false }),
      ...jalur('contoh'),
    ];
    const md = markdownKeputusan({ baris, lamanContoh: new Set(['contoh']), pandu, ujian: null, dijana: 'T' });
    expect(md).toContain('x402 paid reads on Celo mainnet with a transaction hash: 1');
    expect(md).toContain('payments refused by the Agent Vault spending limit: 1');
    expect(md).toContain('verified changes on a real site: 0');
  });

  it('counts manual steps from the adapter config, not from a fixed list', () => {
    expect(langkahManual(pandu)).toHaveLength(6);
    expect(langkahManual({ ...pandu, tab: null })).toHaveLength(5);
  });

  it('rounds each job up to whole days', () => {
    expect(hariTanpaNotis([{ kerja: 'a', laman: 'k', masa_pos: '', masa_sah: '', minit: 1 }, { kerja: 'b', laman: 'k', masa_pos: '', masa_sah: '', minit: 1441 }])).toBe(3);
  });

  it('says "Not yet measured" instead of a number when the ledger has no real change', () => {
    const md = markdownKeputusan({ baris: jalur('contoh'), lamanContoh: new Set(['contoh']), pandu, ujian: null, dijana: 'T' });
    expect(md).toContain('Not yet measured');
    expect(md).not.toMatch(/\| c1 \|/);
    expect(md).toContain('verified changes on a real site: 0');
  });

  it('counts a paid spending-limit test as a paid read and says which one it was (JC2)', () => {
    const uji = b('bayar', 'u1', '2026-12-06T09:22:55Z', 'contoh', { rangkaian: 'celo', sandbox: false, hash: `0x${'4'.repeat(64)}`, ujian_had: true });
    const md = markdownKeputusan({ baris: [...jalur('contoh'), uji], lamanContoh: new Set(['contoh']), pandu, ujian: null, dijana: 'T' });
    expect(md).toContain('Of the paid reads, 1 was a spending-limit test that Agent Vault let through.');
  });

  it('writes the table and the test counts when they exist', () => {
    const md = markdownKeputusan({ baris: jalur('kedai'), lamanContoh: new Set(), pandu, ujian: { fail: 3, lulus: 9, gagal: 0 }, dijana: 'T' });
    expect(md).toContain('| c1 | kedai |');
    expect(md).toContain('9 passed, 0 failed, in 3 files');
  });

  it('reads a Vitest JSON report and rejects other shapes', () => {
    expect(ujianDariVitest({ numTotalTestSuites: 40, numPassedTests: 5, numFailedTests: 1, testResults: [{}, {}] })).toEqual({ fail: 2, lulus: 5, gagal: 1 });
    expect(ujianDariVitest({ hello: 1 })).toBeNull();
  });
});
