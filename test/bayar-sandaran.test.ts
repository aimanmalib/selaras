// First payment with route fallback, the funds check and the spending-rule measurement (decision 0018).
// Fakes only: the gateway, the buy CLI, the chain reads and the Agent Vault proxy never leave the process.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkSumber, loadSumber } from '../src/config.js';
import type { Ambil } from '../src/bayar/dompet-a.js';
import type { Jalan } from '../src/bayar/dompet-b.js';
import { MESEJ_DANA, semakDana, type PembacaBaki } from '../src/bayar/dana.js';
import { bayarBersandaran, bolehSandar, katalogDari, urutanSandaran } from '../src/bayar/sandaran.js';
import { rancang, rekodHad, ukurHad } from '../src/bayar/ukur-had.js';
import type { Baris } from '../src/lejar/lejar.js';
import { KINI, PENANDA, POS, bajet, rantaian, sebut402 } from './bayar-uji.js';

// Frozen shape of config/sumber.json with a fallback order (ids are fixture names, not the live catalogue).
const sumber = checkSumber({
  gerbang_buy: 'https://gateway.usebuy.ai',
  sumber: [
    { id: 'r.pos', laluan: '/v1/r/pos', harga_maks: 0.005 },
    { id: 'r.profil', laluan: '/v1/r/profil', harga_maks: 0.005 },
    { id: 'r.lain', laluan: '/v1/r/lain', harga_maks: 0.005 },
    { id: 'r.murah', laluan: '/v1/r/murah', harga_maks: 0.004, input_lalai: { query: 'q' } },
    { id: 'r.had', laluan: '/v1/r/had', harga_maks: 0.007, peranan: 'ujian-had' },
  ],
  bayaran_pertama: { katalog: 'https://gateway.usebuy.ai/v1/catalog', urutan: ['r.pos', 'r.profil', 'r.lain', 'r.murah'] },
  tempoh_pos_hari: 60,
});
const INPUT = { 'r.pos': { user_id: '1' }, 'r.profil': { username: 'u' }, 'r.lain': { username: 'u' } };
const CUKUP = { cukup: true, mesej: null };

type Jawapan = { kod: number; stdout: string; stderr: string };
const tidakSelesai = (status: number): Jawapan => ({ kod: 0, stdout: `{"error":"upstream_exhausted","paymentSettled":false}${PENANDA}${status}`, stderr: '' });
const berjaya: Jawapan = { kod: 0, stdout: `${JSON.stringify(POS)}${PENANDA}200`, stderr: '' };

function pemandu(jawapan: Record<string, Jawapan>) {
  const dipanggil: string[] = [];
  const ditulis: Baris[] = [];
  const ambil: Ambil = async (url) => ({ status: 402, text: async () => sebut402(url.endsWith('/murah') ? '4000' : '5000') });
  const jalan: Jalan = async (args) => {
    const url = String(args.at(-1));
    dipanggil.push(url.slice(url.lastIndexOf('/') + 1));
    return jawapan[url.slice('https://gateway.usebuy.ai'.length)] ?? berjaya;
  };
  return { alat: { ambil, jalan, av: null, tulis: (b: Baris) => ditulis.push(b), kini: () => KINI }, dipanggil, ditulis };
}

const q = { larian: 'l1', laman: 'contoh', jenisLaman: 'contoh' as const, input: INPUT, larianHari: 1, sandbox: false, lejar: [] };
const c = { bajet, sumber, rantaian: rantaian('tag-ujian') };
const semua = katalogDari('');

describe('route fallback for the first payment', () => {
  it('moves on only after an unsettled 503: 503 → 503 → 200 pays on the third route', async () => {
    const p = pemandu({ '/v1/r/pos': tidakSelesai(503), '/v1/r/profil': tidakSelesai(503) });
    const h = await bayarBersandaran(c, p.alat, q, semua, CUKUP);
    expect(p.dipanggil).toEqual(['pos', 'profil', 'lain']);
    expect(h.cubaan.map((x) => [x.sumber, x.hasil, x.kod])).toEqual([
      ['r.pos', 'ralat', 'upstream_exhausted'],
      ['r.profil', 'ralat', 'upstream_exhausted'],
      ['r.lain', 'bayar', null],
    ]);
    // One ledger line per attempt; the failed ones carry their code and no hash.
    expect(p.ditulis.map((b) => b.jenis)).toEqual(['ralat', 'ralat', 'bayar']);
    expect(p.ditulis.slice(0, 2).every((b) => b.hash === undefined && b.kod === 'upstream_exhausted')).toBe(true);
    expect(h.akhir?.baris.sumber).toBe('r.lain');
  });

  it('stops on any other failure: a 500, a settled 503 and an unknown 503 never reach the next route', async () => {
    for (const j of [
      tidakSelesai(500),
      { kod: 0, stdout: `{"error":"upstream_exhausted","paymentSettled":true}${PENANDA}503`, stderr: '' },
      { kod: 0, stdout: `down${PENANDA}503`, stderr: '' },
    ]) {
      const p = pemandu({ '/v1/r/pos': j });
      const h = await bayarBersandaran(c, p.alat, q, semua, CUKUP);
      expect(p.dipanggil).toEqual(['pos']);
      expect(h.akhir?.baris.jenis).toBe('ralat');
    }
  });

  it('skips a route the live catalogue marks unavailable without calling it, and a route with no input', async () => {
    const katalog = katalogDari(JSON.stringify({ capabilities: [{ id: 'r.pos', available: false }, { id: 'r.profil', available: true }] }));
    const p = pemandu({ '/v1/r/profil': tidakSelesai(503) });
    const h = await bayarBersandaran(c, p.alat, { ...q, input: { 'r.pos': { user_id: '1' }, 'r.profil': { username: 'u' } } }, katalog, CUKUP);
    expect(p.dipanggil).toEqual(['profil', 'murah']);
    expect(h.cubaan[0]).toEqual({ sumber: 'r.pos', hasil: 'langkau-katalog', kod: 'available_false' });
    expect(h.akhir?.baris.jenis).toBe('bayar');
  });

  it('makes no attempt at all when the funds check says no wallet can pay', async () => {
    const p = pemandu({});
    const h = await bayarBersandaran(c, p.alat, q, semua, { cukup: false, mesej: MESEJ_DANA });
    expect(p.dipanggil).toEqual([]);
    expect(p.ditulis).toEqual([]);
    expect(h.tiadaDana).toContain('k-5c530cf2');
  });

  it('only an unsettled 503 counts as safe to fall back from', () => {
    expect(bolehSandar({ jenis: 'ralat', dompet: 'B', kod: 'x', mesej: '', dihantar: true, kunciSamaSahaja: true, statusHttp: 503, selesai: false })).toBe(true);
    expect(bolehSandar({ jenis: 'ralat', dompet: 'A', kod: 'x', mesej: '', dihantar: true, kunciSamaSahaja: true })).toBe(false);
    expect(bolehSandar(null)).toBe(false);
  });

  it('the live config orders every routine route it names and refuses unknown or limit-test ids', () => {
    const live = loadSumber();
    expect(urutanSandaran(live).length).toBe(live.bayaran_pertama?.urutan.length);
    const bad = (urutan: string[]) => () => checkSumber({ ...sumber, bayaran_pertama: { katalog: 'https://k', urutan } });
    expect(bad(['r.tiada'])).toThrow();
    expect(bad(['r.had'])).toThrow();
    expect(bad(['r.pos', 'r.pos'])).toThrow();
  });
});

describe('funds check', () => {
  const pembaca = (usdt: bigint): PembacaBaki => ({ getBalance: async () => 0n, readContract: async () => usdt });

  it('names the faucet task and the owner note when no wallet holds the cheapest route price', async () => {
    const h = await semakDana(rantaian(null), sumber, pembaca(3_999n));
    expect(h.termurah).toBe(0.004);
    expect(h.cukup).toBe(false);
    expect(h.mesej).toContain('selaras dana ya');
    expect(h.baki).toEqual([{ dompet: 'B', alamat: rantaian(null).dompet_ejen, usdt: '0.003999', celo: '0' }]);
  });

  it('is enough once a wallet holds the cheapest price', async () => {
    expect((await semakDana(rantaian(null), sumber, pembaca(4_000n))).cukup).toBe(true);
  });
});

describe('spending-rule measurement', () => {
  const p = rancang(bajet, sumber, 0.007);
  const av = { kunciApi: 'palsu-palsu-palsu-palsu', kad: 'av_wallet_contoh' };
  const proksi = (status: number, teks: string): Ambil => async () => ({ status, text: async () => teks });

  it('plans the route kept above the per-payment rule', () => {
    expect(p).toMatchObject({ sumber: 'r.had', harga: 0.007, had_per_bayaran: 0.006, melebihi: true });
    expect(rancang(bajet, sumber, 0.005).melebihi).toBe(false);
  });

  it('records the Agent Vault refusal body exactly as sent, marked proof', async () => {
    const teks = '{"ok":false,"code":"limit_reached","message":"per-payment limit"}';
    const r = await ukurHad(bajet, p, av, proksi(402, teks), { badan: '{}', kunci: 'ukur-r-had-20261204-1', kini: KINI });
    expect(r).toMatchObject({ asal: 'agent-vault', bukti: true, kod: 'limit_reached', status_http: 402, badan_mentah: teks });
    expect(JSON.stringify(r)).not.toContain(av.kunciApi);
  });

  it('never marks a payment or another error as proof', async () => {
    const dibayar = await ukurHad(bajet, p, av, proksi(200, '{"ok":true,"outcome":"paid","txHash":"0x01"}'), { badan: '{}', kunci: 'ukur-r-had-20261204-1', kini: KINI });
    expect(dibayar.bukti).toBe(false);
  });

  it('keeps only payment fields and a hash of a paid answer, never the seller data (JC3)', async () => {
    const teks = JSON.stringify({ ok: true, outcome: 'paid', txHash: '0x02', amount: '0.007', body: '{"capability":"r.had","data":{"items":[{"caption":"orang lain","display_url":"https://scontent.cdninstagram.com/x.jpg"}]', truncated: true });
    const r = await ukurHad(bajet, p, av, proksi(200, teks), { badan: '{}', kunci: 'ukur-r-had-20261204-1', kini: KINI });
    expect(r.badan_mentah).toBeNull();
    expect(r.dibayar).toEqual({ outcome: 'paid', txHash: '0x02', amount: '0.007', capability: 'r.had', sha256: createHash('sha256').update(teks).digest('hex') });
    expect(JSON.stringify(r)).not.toMatch(/caption|cdninstagram|display_url/);
    const ralat = await ukurHad(bajet, p, av, proksi(500, '{"ok":false,"code":"server_draining"}'), { badan: '{}', kunci: 'ukur-r-had-20261204-1', kini: KINI });
    expect(ralat).toMatchObject({ bukti: false, kod: 'server_draining' });
    expect(rekodHad(p, { jenis: 'menunggu-pemilik', dompet: 'A', idKelulusan: null, tamat: null }, null, KINI)).toMatchObject({ bukti: true, kod: 'pending' });
  });
});
