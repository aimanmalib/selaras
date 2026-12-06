// Agent Vault rule tests (JURI-P3 JD1, decision 0028): the two answers Agent Vault really sent on 6 Dec, a seller rule
// hold (HTTP 202 pending) and a per-payment refusal (403 limit_reached), read by the wallet-A classifier and turned into
// proof records and ledger lines. Fixtures are the recorded bodies (no key, no third-party data).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, checkSumber } from '../src/config.js';
import { bacaJawapanA } from '../src/bayar/dompet-a.js';
import { barisLejarHad, patutDiukur, rancang, rekodHad } from '../src/bayar/ukur-had.js';
import { penolakanTerakhir } from '../src/cuba/kerja.js';
import type { Baris } from '../src/lejar/lejar.js';
import { KINI, bajet } from './bayar-uji.js';

const fixture = (n: string): { status: number; badan: Record<string, unknown> } =>
  JSON.parse(readFileSync(path.join(REPO_ROOT, 'test/fixtures/agentvault', n), 'utf8')) as { status: number; badan: Record<string, unknown> };
const TAHAN = fixture('pay-202-pending.json');
const TOLAK = fixture('pay-403-limit-reached.json');

const sumber = checkSumber({
  gerbang_buy: 'https://gateway.usebuy.ai',
  sumber: [
    { id: 'r.pos', laluan: '/v1/r/pos', harga_maks: 0.005 },
    { id: 'r.had', laluan: '/v1/r/had', harga_maks: 0.007, peranan: 'ujian-had' },
    { id: 'r.penjual', laluan: '/v1/r/penjual', harga_maks: 0.004, peranan: 'ujian-penjual', input_lalai: { durationMinutes: 1 } },
    { id: 'r.besar', laluan: '/v1/r/besar', harga_maks: 0.02, peranan: 'ujian-had-bayaran' },
  ],
  tempoh_pos_hari: 60,
});

describe('Agent Vault rule answers (recorded 6 Dec)', () => {
  it('reads the 202 hold as waiting for the owner, with the approval id and an ISO expiry', () => {
    const h = bacaJawapanA(TAHAN.status, TAHAN.badan);
    expect(h).toEqual({ jenis: 'menunggu-pemilik', dompet: 'A', idKelulusan: TAHAN.badan.approvalId, tamat: new Date(TAHAN.badan.approvalExpiresAt as number).toISOString() });
  });

  it('reads the 403 limit_reached as an Agent Vault refusal', () => {
    expect(bacaJawapanA(TOLAK.status, TOLAK.badan)).toMatchObject({ jenis: 'ditolak-had', kod: 'limit_reached' });
  });

  it('records the hold as proof and writes a held line with the approval id', () => {
    const p = rancang(bajet, sumber, 0.003606, 'ujian-penjual');
    const r = rekodHad(p, bacaJawapanA(TAHAN.status, TAHAN.badan), { status: TAHAN.status, teks: JSON.stringify(TAHAN.badan) }, KINI);
    expect(r).toMatchObject({ bukti: true, kod: 'pending', peranan: 'ujian-penjual', status_http: 202 });
    const b = barisLejarHad(r, 'docs/proof/had/x.json');
    expect(b?.jenis).toBe('menunggu-pemilik');
    expect(b?.medan).toMatchObject({ dompet: 'A', sandbox: false, id_kelulusan: TAHAN.badan.approvalId, ujian_had: true });
  });

  it('records the refusal as a ditolak-had line', () => {
    const p = rancang(bajet, sumber, 0.019, 'ujian-had-bayaran');
    const r = rekodHad(p, bacaJawapanA(TOLAK.status, TOLAK.badan), { status: TOLAK.status, teks: JSON.stringify(TOLAK.badan) }, KINI);
    expect(barisLejarHad(r, 'docs/proof/had/y.json')).toMatchObject({ jenis: 'ditolak-had', medan: { harga: 0.019, kod: 'limit_reached' } });
  });

  it('measures the seller rule only under the cap, and the limit tests only above it', () => {
    expect(patutDiukur(rancang(bajet, sumber, 0.003606, 'ujian-penjual'))).toBe(true);
    expect(patutDiukur(rancang(bajet, sumber, 0.019, 'ujian-penjual'))).toBe(false);
    expect(patutDiukur(rancang(bajet, sumber, 0.019, 'ujian-had-bayaran'))).toBe(true);
    expect(patutDiukur(rancang(bajet, sumber, 0.005, 'ujian-had-bayaran'))).toBe(false);
  });
});

describe('test sources in config/sumber.json', () => {
  it('accepts the three test roles and refuses any other', () => {
    const asas = { gerbang_buy: 'https://gateway.usebuy.ai', tempoh_pos_hari: 60 };
    expect(() => checkSumber({ ...asas, sumber: [{ id: 'a', laluan: '/v1/a', harga_maks: 1, peranan: 'lain' }] })).toThrow(/peranan/);
  });

  it('never lets a test source into the first-payment order', () => {
    const asas = { gerbang_buy: 'https://gateway.usebuy.ai', tempoh_pos_hari: 60, sumber: sumber.sumber };
    expect(() => checkSumber({ ...asas, bayaran_pertama: { katalog: 'https://gateway.usebuy.ai/v1/catalog', urutan: ['r.penjual'] } })).toThrow(/urutan/);
  });
});

describe('/cuba step 6 picks Agent Vault’s newest rule answer', () => {
  const b = (jenis: Baris['jenis'], masa: string, medan: Record<string, unknown> = {}): Baris => ({ jenis, masa, id: masa, larian: 'l', laman: 'contoh', ...medan });
  const ditahan = { dompet: 'A', sandbox: false, ujian_had: true };

  it('shows a held rule test when it is the newest', () => {
    const l = [b('ditolak-had', '2026-12-06T10:00:00Z'), b('menunggu-pemilik', '2026-12-06T11:00:00Z', ditahan)];
    expect(penolakanTerakhir(l)?.jenis).toBe('menunggu-pemilik');
  });

  it('ignores an approval request from an ordinary run', () => {
    const l = [b('ditolak-had', '2026-12-06T10:00:00Z'), b('menunggu-pemilik', '2026-12-06T11:00:00Z', { dompet: 'A', sandbox: false })];
    expect(penolakanTerakhir(l)?.jenis).toBe('ditolak-had');
  });
});
