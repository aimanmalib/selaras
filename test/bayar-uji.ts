// Shared fakes for the payment tests: frozen config shapes (not the owner's live values), a fake fetch and a fake
// buy CLI. Nothing here touches a network or a wallet.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, checkBajet, checkRantaian, checkSumber } from '../src/config.js';
import type { Alat, bacaBerbayar } from '../src/bayar/bayar.js';
import type { Ambil } from '../src/bayar/dompet-a.js';
import type { Jalan } from '../src/bayar/dompet-b.js';
import type { Baris } from '../src/lejar/lejar.js';

export const fixture = (n: string): unknown => JSON.parse(readFileSync(path.join(REPO_ROOT, 'test/fixtures/buy', n), 'utf8')) as unknown;
export const SEBUT = fixture('quote-402.json');
export const POS = fixture('instagram-posts-v1.json');

// Frozen test config (shape of config/*.json, not the owner's live values).
export const bajet = checkBajet({
  mata_wang: 'USD',
  had_kad_agent_vault: { per_bayaran: 0.006, mingguan: 0.25, tiga_puluh_hari: 1 },
  kuota_dompet_a: { bayaran: 2, hari_berguling: 30 },
  dasar_dompet: 'av-dahulu',
  dompet_b: { akaun: 'utama', akaun_sandbox: 'ujian', had_harian: 0.01, token: 'USDT', token_sandbox: 'USDC', home: '~/.config/selaras/buy-home-mainnet', home_sandbox: 'dalaman/pasang/buy-home' },
  agent_vault: { proksi: 'https://proksi.contoh', laluan_bayar: '/v1/wallet/pay', had_masa_saat: 1 },
  lejar: { folder: 'state/lejar' },
});
export const sumber = checkSumber({
  gerbang_buy: 'https://gateway.usebuy.ai',
  sumber: [
    { id: 'pos.biasa', laluan: '/v1/social/instagram/tools/pos', harga_maks: 0.005 },
    { id: 'pos.dalam', laluan: '/v1/social/instagram/tools/pos-dalam', harga_maks: 0.007, peranan: 'ujian-had' },
  ],
  tempoh_pos_hari: 60,
});
export const rantaian = (kod: string | null) =>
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

export const KINI = new Date('2026-12-04T03:00:00Z');
export const KUNCI_API = 'palsu-palsu-palsu-palsu';
export const KUNCI_R = 'baca-contoh-r-20261204-1';
export const PENANDA = '\n__selaras_http__';

export function sebut402(atomik = '5000'): string {
  const s = JSON.parse(JSON.stringify(SEBUT)) as { accepts: { maxAmountRequired: string }[] };
  for (const a of s.accepts) a.maxAmountRequired = atomik;
  return JSON.stringify(s);
}

export function alat(o: { proksi?: unknown; proksiStatus?: number; cli?: { kod: number; stdout: string; stderr: string }; harga?: string; av?: boolean }) {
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

export const q = (o: Partial<Parameters<typeof bacaBerbayar>[2]> = {}) => ({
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
