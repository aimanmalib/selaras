// Payments (PRD K9–K11, K18, K32, 5.1, 5.5): quote, keys, both wallets, the wallet policy and one ledger line per outcome.
// Nothing here touches a network or a wallet: fetch and the buy CLI are fakes.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, checkBajet, checkRantaian, checkSumber } from '../src/config.js';
import { bacaBerbayar, type Alat } from '../src/bayar/bayar.js';
import { bacaJawapanA, bayarA, type Ambil } from '../src/bayar/dompet-a.js';
import { argsB, argsHadHarian, bacaHasilB, type Jalan } from '../src/bayar/dompet-b.js';
import { KUNCI_SAH, kunciBaca } from '../src/bayar/kunci.js';
import { bacaSebut, usdDariAtomik } from '../src/bayar/sebut.js';
import { belanjaBHariIni, pilihDompet, semakBajet } from '../src/dasar/dompet.js';
import type { Baris } from '../src/lejar/lejar.js';

const fixture = (n: string): unknown => JSON.parse(readFileSync(path.join(REPO_ROOT, 'test/fixtures/buy', n), 'utf8')) as unknown;
const SEBUT = fixture('quote-402.json');
const POS = fixture('instagram-posts-v1.json');

// Frozen test config (shape of config/*.json, not the owner's live values).
const bajet = checkBajet({
  mata_wang: 'USD',
  had_kad_agent_vault: { per_bayaran: 0.006, mingguan: 0.25, tiga_puluh_hari: 1 },
  kuota_dompet_a: { bayaran: 2, hari_berguling: 30 },
  dasar_dompet: 'av-dahulu',
  dompet_b: { akaun: 'utama', akaun_sandbox: 'ujian', had_harian: 0.01, token: 'USDT', token_sandbox: 'USDC', home: '~/.config/selaras/buy-home-mainnet', home_sandbox: 'dalaman/pasang/buy-home' },
  agent_vault: { proksi: 'https://proksi.contoh', laluan_bayar: '/v1/wallet/pay', had_masa_saat: 1 },
  lejar: { folder: 'state/lejar' },
});
const sumber = checkSumber({
  gerbang_buy: 'https://gateway.usebuy.ai',
  sumber: [
    { id: 'pos.biasa', laluan: '/v1/social/instagram/tools/pos', harga_maks: 0.005 },
    { id: 'pos.dalam', laluan: '/v1/social/instagram/tools/pos-dalam', harga_maks: 0.007, peranan: 'ujian-had' },
  ],
  tempoh_pos_hari: 60,
});
const rantaian = (kod: string | null) =>
  checkRantaian({
    rantai_id: 42220,
    nama: 'Celo mainnet',
    rpc: ['https://rpc.contoh'],
    kod_atribusi: kod,
    dompet_ejen: '0x78d8Eca58b17E25dE49a91595eDceb7edC026696',
    dompet_peti: null,
    registri_identiti: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432',
    id_ejen: kod ? 42 : null,
    usdt_kontrak: '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e',
    usdt_perpuluhan: 6,
    penerima_buy: '0x20faAca5F980E29639A0FCC6dcA6988E18ed333B',
    fasilitator_x402: '0x0d74D5Cefd2e7F24E623330ebE3d8D4cB45fFB48',
    laluan_kunci: '~/.config/selaras/ejen.key',
  });

const KINI = new Date('2026-12-04T03:00:00Z');
const KUNCI_API = 'palsu-palsu-palsu-palsu';
const KUNCI_R = 'baca-contoh-r-20261204-1';
const PENANDA = '\n__selaras_http__';

function sebut402(atomik = '5000'): string {
  const s = JSON.parse(JSON.stringify(SEBUT)) as { accepts: { maxAmountRequired: string }[] };
  for (const a of s.accepts) a.maxAmountRequired = atomik;
  return JSON.stringify(s);
}

function alat(o: { proksi?: unknown; proksiStatus?: number; cli?: { kod: number; stdout: string; stderr: string }; harga?: string; av?: boolean }) {
  const panggilan: { url: string; headers: Record<string, string>; body: string }[] = [];
  const cli: (readonly string[])[] = [];
  const ditulis: Baris[] = [];
  const ambil: Ambil = async (url, init) => {
    panggilan.push({ url, headers: init.headers, body: init.body });
    if (url.startsWith('https://gateway.usebuy.ai/')) return { status: 402, text: async () => sebut402(o.harga) };
    return { status: o.proksiStatus ?? 200, text: async () => JSON.stringify(o.proksi) };
  };
  const jalan: Jalan = async (args) => {
    cli.push(args);
    return o.cli ?? { kod: 0, stdout: `${JSON.stringify(POS)}${PENANDA}200`, stderr: '' };
  };
  const a: Alat = { ambil, jalan, av: o.av === false ? null : { kunciApi: KUNCI_API, kad: 'av_wallet_contoh' }, tulis: (b) => ditulis.push(b), kini: () => KINI };
  return { a, panggilan, cli, ditulis };
}

const q = (o: Partial<Parameters<typeof bacaBerbayar>[2]> = {}) => ({
  larian: 'l1',
  laman: 'contoh',
  jenisLaman: 'contoh' as const,
  sumberId: 'pos.biasa',
  input: { queryParams: { user_id: '1' } },
  larianHari: 1,
  sandbox: true,
  lejar: [],
  ...o,
});

describe('402 quote', () => {
  it('reads USD from atomic amounts without float drift', () => {
    expect(usdDariAtomik('5000')).toBe(0.005);
    expect(usdDariAtomik('7000')).toBe(0.007);
    expect(usdDariAtomik('1250000')).toBe(1.25);
    expect(() => usdDariAtomik('5e3')).toThrow();
  });

  it('picks the offer on the asked network and token from a measured envelope', () => {
    const usdt = bacaSebut(SEBUT, 'celo', 'USDT');
    expect(usdt).toMatchObject({ harga: 0.005, token: 'Tether USD', aset: '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e' });
    expect(bacaSebut(SEBUT, 'celo-sepolia', 'USDC').aset).toBe('0x01C5C0122039549AD1493B8220cABEdD739BC44E');
    expect(() => bacaSebut(SEBUT, 'base', 'USDC')).toThrow(/no exact offer/);
    expect(() => bacaSebut({ error: 'x' }, 'celo')).toThrow(/not an x402 quote/);
  });
});

describe('sandbox smoke route in config', () => {
  it('accepts a complete uji_sandbox entry and refuses one without input', () => {
    const asas = { gerbang_buy: 'https://gateway.usebuy.ai', sumber: [{ id: 'a', laluan: '/v1/a', harga_maks: 0.005 }], tempoh_pos_hari: 60 };
    expect(checkSumber({ ...asas, uji_sandbox: { id: 'x', laluan: '/v1/x', harga_maks: 0.004, input: { query: 'q' } } }).uji_sandbox?.id).toBe('x');
    expect(() => checkSumber({ ...asas, uji_sandbox: { id: 'x', laluan: '/v1/x', harga_maks: 0.004 } })).toThrow(/uji_sandbox/);
  });
});

describe('idempotency keys', () => {
  it('are deterministic, safe and at most 64 characters, even for long buy capability names', () => {
    const panjang = 'monid.instagram.tikhub.api-v1-instagram-v1-fetch-user-posts';
    const k = kunciBaca('contoh', panjang, KINI, 3);
    expect(k).toMatch(KUNCI_SAH);
    expect(k.startsWith('baca-contoh-')).toBe(true);
    expect(k.endsWith('-20261204-3')).toBe(true);
    expect(kunciBaca('contoh', panjang, KINI, 3)).toBe(k);
    expect(kunciBaca('contoh', `${panjang}-v2`, KINI, 3)).not.toBe(k);
    expect(kunciBaca('contoh', 'pos', KINI, 1)).toBe('baca-contoh-pos-20261204-1');
    expect(() => kunciBaca('contoh', 'pos', KINI, 0)).toThrow();
  });
});

describe('wallet A (Agent Vault /v1/wallet/pay)', () => {
  it('reads a paid answer, a pending approval, a card refusal and an unknown outcome', () => {
    const paid = bacaJawapanA(200, { ok: true, outcome: 'paid', txHash: '0xab', amount: '0.005', token: 'USDT', network: 'celo', httpStatus: 200, body: '{"a":1}' });
    expect(paid).toMatchObject({ jenis: 'bayar', dompet: 'A', hash: '0xab', jumlah: '0.005', jawapan: { a: 1 } });
    expect(bacaJawapanA(202, { ok: true, outcome: 'pending', approvalId: 'ap1', approvalExpiresAt: 't' })).toMatchObject({ jenis: 'menunggu-pemilik', idKelulusan: 'ap1' });
    const badan = { ok: false, code: 'limit_reached', message: 'per-payment limit', sent: false };
    expect(bacaJawapanA(402, badan)).toEqual({ jenis: 'ditolak-had', dompet: 'A', kod: 'limit_reached', badan });
    expect(bacaJawapanA(502, { ok: false, code: 'payment_outcome_unknown', sent: true })).toMatchObject({ jenis: 'ralat', kunciSamaSahaja: true, dihantar: true });
    expect(bacaJawapanA(400, { ok: false, code: 'price_over_max', sent: false })).toMatchObject({ jenis: 'ralat', kunciSamaSahaja: false, dihantar: false });
  });

  it('sends the key only as a bearer header and the documented body fields', async () => {
    const { a, panggilan } = alat({ proksi: { ok: true, outcome: 'paid', txHash: '0x1', body: '{}' } });
    await bayarA(a.ambil, bajet.agent_vault, KUNCI_API, { kad: 'av_wallet_x', url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'POST', badan: '{}', maks: 0.007, kunci: KUNCI_R });
    const p = panggilan[0];
    expect(p?.url).toBe('https://proksi.contoh/v1/wallet/pay');
    expect(p?.headers.authorization).toBe(`Bearer ${KUNCI_API}`);
    expect(JSON.parse(p?.body ?? '')).toEqual({ card: 'av_wallet_x', url: 'https://gateway.usebuy.ai/v1/r', method: 'POST', body: '{}', maxAmount: '0.007', idempotencyKey: KUNCI_R });
    await expect(bayarA(a.ambil, bajet.agent_vault, KUNCI_API, { kad: 'av_wallet_x', url: 'https://evil.contoh/', kaedah: 'GET', maks: 0.005, kunci: KUNCI_R })).rejects.toThrow(/gateway/);
  });

  it('treats no answer as an unknown outcome that may only be retried with the same key', async () => {
    const ambil: Ambil = async () => {
      throw new Error('socket hang up');
    };
    const h = await bayarA(ambil, bajet.agent_vault, KUNCI_API, { kad: 'av_wallet_x', url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'GET', maks: 0.005, kunci: KUNCI_R });
    expect(h).toMatchObject({ jenis: 'ralat', kod: 'write_outcome_unknown', kunciSamaSahaja: true });
  });
});

describe('wallet B (buy CLI)', () => {
  it('builds sandbox and mainnet arguments with the cap, token and ERC-8004 header', () => {
    const s = argsB(bajet.dompet_b, { url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'POST', badan: '{}', maks: 0.005, sandbox: true });
    expect(s.slice(0, 5)).toEqual(['--sandbox', '--json', '--account', 'ujian', 'curl']);
    expect(s).toContain('USDC');
    expect(s.join(' ')).not.toContain('X-8004');
    const m = argsB(bajet.dompet_b, { url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'POST', maks: 0.005, sandbox: false, idEjen: '42' });
    expect(m).not.toContain('--sandbox');
    expect(m).toContain('X-8004-Agent-Id: 42');
    expect(m).toContain('USDT');
    expect(m.at(-1)).toBe('https://gateway.usebuy.ai/v1/r');
    expect(() => argsB(bajet.dompet_b, { url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'GET', maks: 5, sandbox: false })).toThrow();
    expect(argsHadHarian(bajet.dompet_b, false)).toEqual(['--json', 'account', 'cap', 'utama', '0.01']);
  });

  it('reads the hash from the route answer and names CLI refusals that never signed', () => {
    const ok = bacaHasilB({ kod: 0, stdout: `${JSON.stringify(POS)}${PENANDA}200`, stderr: '' });
    expect(ok).toMatchObject({ jenis: 'bayar', dompet: 'B', hash: '0x0000000000000000000000000000000000000000000000000000000000000002', jumlah: '0.005', statusHttp: 200 });
    const cap = bacaHasilB({ kod: 1, stdout: '', stderr: '{"error":{"code":"amount_exceeds_max","message":"challenge amount 0.005 USDC exceeds cap 0.001 USDC"}}\n' });
    expect(cap).toMatchObject({ jenis: 'ralat', kod: 'amount_exceeds_max', dihantar: false });
    expect(bacaHasilB({ kod: 0, stdout: `{"error":"provider_error","paymentSettled":false}${PENANDA}502`, stderr: '' })).toMatchObject({ jenis: 'ralat', kod: 'provider_error', statusHttp: 502, selesai: false });
    expect(bacaHasilB({ kod: 0, stdout: `upstream down${PENANDA}503`, stderr: '' })).toMatchObject({ jenis: 'ralat', kod: 'http_503', dihantar: true, selesai: null });
  });
});

describe('wallet policy av-dahulu and the budget guard', () => {
  const bayarA = (masa: string) => ({ jenis: 'bayar', masa, dompet: 'A', jumlah: '0.005' });
  it('pays the sample site from B, a real site from A until the rolling quota is used', () => {
    expect(pilihDompet(bajet, { jenisLaman: 'contoh', avSedia: true, lejar: [], kini: KINI })).toBe('B');
    expect(pilihDompet(bajet, { jenisLaman: 'sebenar', avSedia: false, lejar: [], kini: KINI })).toBe('B');
    expect(pilihDompet(bajet, { jenisLaman: 'sebenar', avSedia: true, lejar: [bayarA('2026-12-01T00:00:00Z')], kini: KINI })).toBe('A');
    const dua = [bayarA('2026-12-01T00:00:00Z'), bayarA('2026-12-02T00:00:00Z')];
    expect(pilihDompet(bajet, { jenisLaman: 'sebenar', avSedia: true, lejar: dua, kini: KINI })).toBe('B');
    const lama = [bayarA('2026-10-01T00:00:00Z'), bayarA('2026-12-02T00:00:00Z')];
    expect(pilihDompet(bajet, { jenisLaman: 'sebenar', avSedia: true, lejar: lama, kini: KINI })).toBe('A');
  });

  it('refuses a changed price and wallet B past its daily cap, but never refuses wallet A for a card limit', () => {
    expect(semakBajet(bajet, 'B', 0.006, 0.005, [], KINI)).toMatchObject({ ok: false, jenis: 'harga-berubah' });
    const hariIni = [{ jenis: 'bayar', masa: '2026-12-04T01:00:00Z', dompet: 'B', jumlah: '0.005' }, { jenis: 'bayar', masa: '2026-12-03T23:00:00Z', dompet: 'B', jumlah: '0.005' }];
    expect(belanjaBHariIni(hariIni, KINI)).toBe(0.005);
    expect(semakBajet(bajet, 'B', 0.005, 0.005, hariIni, KINI)).toEqual({ ok: true });
    expect(semakBajet(bajet, 'B', 0.005, 0.005, [...hariIni, { ...hariIni[0], masa: '2026-12-04T02:00:00Z' } as (typeof hariIni)[0]], KINI)).toMatchObject({ ok: false, jenis: 'ditolak-bajet' });
    // 0.007 is above the 0.006 card rule; only Agent Vault may refuse it (R5).
    expect(semakBajet(bajet, 'A', 0.007, 0.007, [], KINI)).toEqual({ ok: true });
  });
});

describe('one paid read writes exactly one ledger line', () => {
  it('refuses mainnet before the attribution tag is set, before any network call', async () => {
    const { a, panggilan, cli } = alat({});
    await expect(bacaBerbayar({ bajet, sumber, rantaian: rantaian(null) }, a, q({ sandbox: false }))).rejects.toThrow(/attribution tag/);
    expect(panggilan).toHaveLength(0);
    expect(cli).toHaveLength(0);
  });

  it('records a sandbox wallet B payment with hash, key and route but not the answer', async () => {
    const { a, ditulis } = alat({});
    const k = await bacaBerbayar({ bajet, sumber, rantaian: rantaian(null) }, a, q());
    expect(ditulis).toHaveLength(1);
    expect(k.baris).toMatchObject({ jenis: 'bayar', dompet: 'B', sandbox: true, rangkaian: 'celo-sepolia', jumlah: '0.005', kunci_idempoten: 'baca-contoh-pos-biasa-20261204-1', status_http: 200 });
    expect(k.baris.hash).toMatch(/^0x0+2$/);
    expect(JSON.stringify(k.baris)).not.toContain('caption');
  });

  it('writes harga-berubah and pays nothing when the quote rises above the cap', async () => {
    const { a, cli, ditulis } = alat({ harga: '6000' });
    await bacaBerbayar({ bajet, sumber, rantaian: rantaian(null) }, a, q());
    expect(cli).toHaveLength(0);
    expect(ditulis[0]?.jenis).toBe('harga-berubah');
  });

  it("keeps Agent Vault's own refusal body on a ditolak-had line, and never the API key", async () => {
    const badan = { ok: false, code: 'limit_reached', message: 'over the per-payment limit', sent: false };
    const { a, ditulis } = alat({ proksi: badan, proksiStatus: 402, harga: '7000' });
    await bacaBerbayar({ bajet, sumber, rantaian: rantaian('0xtag') }, a, q({ sandbox: false, jenisLaman: 'sebenar', sumberId: 'pos.dalam', dompet: 'A' }));
    expect(ditulis[0]).toMatchObject({ jenis: 'ditolak-had', dompet: 'A', kod: 'limit_reached', badan_jawapan: badan, harga: 0.007 });
    expect(JSON.stringify(ditulis)).not.toContain(KUNCI_API);
  });

  it('writes menunggu-pemilik once when the owner must approve the seller', async () => {
    const { a, ditulis } = alat({ proksi: { ok: true, outcome: 'pending', approvalId: 'ap9', approvalExpiresAt: '2026-12-04T03:15:00Z' }, proksiStatus: 202 });
    await bacaBerbayar({ bajet, sumber, rantaian: rantaian('0xtag') }, a, q({ sandbox: false, jenisLaman: 'sebenar' }));
    expect(ditulis.map((b) => b.jenis)).toEqual(['menunggu-pemilik']);
    expect(ditulis[0]).toMatchObject({ id_kelulusan: 'ap9' });
  });
});
