// JC2: the home page shows real ledger lines (never a "Limit hit" stamp without Agent Vault's own refusal), the paid
// limit test lands in the ledger, T6 is recorded from its public link, and a `no_account` error reads as a sentence.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { binaApp, binaKonteks, type Konteks } from '../src/web/pelayan.js';
import { baca, baris as barisLejar, tambah } from '../src/lejar/lejar.js';
import { barisUtama, kunciKod, statusBukti, type BarisBukti } from '../src/web/papan-data.js';
import { barisLejarHad, type RekodHad } from '../src/bayar/ukur-had.js';
import { catatLejarHad } from '../src/bayar/arahan.js';
import { loadMessages } from '../src/i18n.js';
import { bacaanTerakhir } from '../src/cuba/kerja.js';

const HASH = `0x${'cd'.repeat(32)}`;
let tmp: string;
let k: Konteks;
let app: FastifyInstance;

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'selaras-larian-'));
  k = binaKonteks({ folderContoh: path.join(tmp, 'contoh'), folderLejar: path.join(tmp, 'lejar'), failKelulusan: path.join(tmp, 'kelulusan', 'k.json'), jam: () => Date.parse('2026-12-06T12:00:00Z') });
  app = binaApp(k);
});
afterEach(async () => {
  await app.close();
  rmSync(tmp, { recursive: true, force: true });
});

const tulis = (jenis: Parameters<typeof barisLejar>[0], medan: Record<string, unknown>, masa: string): void =>
  tambah(path.join(tmp, 'lejar'), barisLejar(jenis, 'r1', 'contoh', medan, new Date(masa)));

function rekod(over: Partial<RekodHad>): RekodHad {
  return { masa: '2026-12-06T09:22:55.881Z', asal: 'agent-vault', bukti: false, sumber: 'ig.posts', harga: 0.007, had_per_bayaran: 0.006, kod: null, status_http: 200, badan_mentah: null, catatan: '', ...over };
}

describe('home page "one run" table (JC2, JB5-b)', () => {
  it('lists real mainnet payments with a Celoscan link and no "Limit hit" stamp while Agent Vault has not refused', async () => {
    tulis('bayar', { rangkaian: 'celo', sandbox: false, jumlah: '0.005', token: 'USDT', hash: HASH }, '2026-12-06T09:21:19Z');
    tulis('bayar', { rangkaian: 'celo-sepolia', sandbox: true, jumlah: '0.005', hash: HASH.replace('cd', 'ef') }, '2026-12-06T08:30:00Z');
    for (const [url, had] of [['/', 'Limit hit'], ['/ms', 'Had dicapai']] as const) {
      const html = (await app.inject(url)).body;
      expect(html).toContain(`href="https://celoscan.io/tx/${HASH}"`);
      expect(html).not.toContain(had);
      expect(html).not.toContain('celo-sepolia.blockscout.com');
    }
  });

  it('shows the "Limit hit" stamp only for an Agent Vault refusal line', async () => {
    tulis('ditolak-had', { rangkaian: 'celo', sandbox: false, harga: 0.007, kod: 'limit_reached' }, '2026-12-06T10:00:00Z');
    expect((await app.inject('/')).body).toContain('Limit hit');
  });

  it('never fills the table from the labelled sample ledger', () => {
    expect(barisUtama({ contoh: true, baris: [barisLejar('bayar', 'r', 'contoh', { hash: HASH })] }, ['bayar'], 6)).toEqual([]);
  });
});

describe('limit test lines in the ledger (JC2 /lejar)', () => {
  it('a paid measurement becomes one payment line, written once', () => {
    const r = rekod({ dibayar: { outcome: 'paid', txHash: HASH, amount: '0.007', capability: 'ig.posts', sha256: 'a'.repeat(64) } });
    const folder = path.join(tmp, 'lejar');
    expect(catatLejarHad(r, 'docs/proof/had/x.json', folder)).toBe(true);
    expect(catatLejarHad(r, 'docs/proof/had/x.json', folder)).toBe(false);
    const l = baca(folder);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ jenis: 'bayar', hash: HASH, jumlah: '0.007', rangkaian: 'celo', sandbox: false, masa: r.masa });
  });

  it('the try-it page never shows the limit-test payment as the shop read', () => {
    const baca = barisLejar('bayar', 'r', 'contoh', { rangkaian: 'celo', hash: HASH }, new Date('2026-12-06T09:21:00Z'));
    const uji = barisLejar('bayar', 'u', 'contoh', { rangkaian: 'celo', hash: `0x${'4'.repeat(64)}`, ujian_had: true }, new Date('2026-12-06T09:22:00Z'));
    expect(bacaanTerakhir([baca, uji])?.hash).toBe(HASH);
  });

  it('a refusal is a ditolak-had line and an error leaves none', () => {
    expect(barisLejarHad(rekod({ bukti: true, kod: 'limit_reached', status_http: 402 }), 'f')?.jenis).toBe('ditolak-had');
    expect(barisLejarHad(rekod({ kod: 'boom', status_http: 500 }), 'f')).toBeNull();
  });

  it('the recorded 0.007 payment in docs/proof/had maps to a payment line', () => {
    const fail = path.join(tmp, 'had.json');
    writeFileSync(fail, JSON.stringify(rekod({ dibayar: { outcome: 'paid', txHash: HASH, amount: '0.007', capability: null, sha256: 'b'.repeat(64) } })));
    expect(barisLejarHad(rekod({ dibayar: { outcome: 'paid', txHash: HASH, amount: '0.007', capability: null, sha256: 'b'.repeat(64) } }), fail)?.jenis).toBe('bayar');
  });
});

describe('proof rows and error text (JC2 /bukti, /lejar)', () => {
  it('records an outside post only from an https link', () => {
    const r: BarisBukti = { id: 'T6', kumpulan: 'trek', syarat: { luar: true }, pautan: 'https://x.com/a/status/1' };
    expect(statusBukti(r, [], null)).toBe('ada');
    expect(statusBukti({ ...r, pautan: null }, [], null)).toBe('belum');
  });

  it('gives no_account a sentence in both languages', () => {
    for (const lang of ['en', 'ms'] as const) {
      const m = loadMessages(lang);
      expect(kunciKod('no_account', (x) => x in m)).toBe('kod.no_account');
    }
  });
});
