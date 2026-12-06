#!/usr/bin/env node
// Command line entry. `larian --semua` is the scheduled run (PRD K23); `undur` (roll back) arrives with the vault (P5).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, homeBuy, loadBajet, loadJadual, loadKad, loadModel, loadRantaian, loadSumber, loadLaman, loadPeti, mayTransact } from './config.js';
import { ABI_REGISTRI } from './rantaian/abi.js';
import { arahanDaftar } from './rantaian/daftar-arahan.js';
import { daftar, kadEjen } from './rantaian/identiti.js';
import { klienBaca } from './rantaian/klien.js';
import { bacaBukti, cetak, sahkan, type Nod } from './rantaian/sahkan.js';
import { getAddress, http } from 'viem';
import { toDataSuffix } from '@celo/attribution-tags';
import { bacaBerbayar } from './bayar/bayar.js';
import { ambilSebenar, avDariEnv, jalanBuy } from './bayar/hos.js';
import { importKunciBuy } from './bayar/buy-import.js';
import { PagarKunciError, bukaPenandatangan } from './rantaian/tandatangan.js';
import { baca, rahsiaEnv, tambah } from './lejar/lejar.js';
import { bacaPos } from './sumber/instagram.js';
import { loadSaluran } from './ejen/saluran-config.js';
import { loadTetapanAwal, loadWeb } from './web/web-config.js';
import { akaunContoh, hidangkan } from './web/arahan.js';
import { jalanSemua } from './ejen/jalan.js';
import { arahanHidupContoh } from './peti/hidup-arahan.js';
import { arahanBayarPertama, arahanTukar, arahanUkurHad, katalogHidup } from './bayar/arahan.js';
import type { Katalog } from './bayar/sandaran.js';
import { arahanKeputusan } from './lejar/keputusan-arahan.js';

export function version(root = REPO_ROOT): string {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };
  return pkg.version;
}

/** Load and check every config file; returns lines to print. Throws ConfigError on the first bad file. */
export function checkConfig(root = REPO_ROOT): string[] {
  const r = loadRantaian(root);
  loadBajet(root);
  loadSumber(root);
  loadModel(root);
  loadJadual(root);
  loadLaman('contoh', root);
  loadPeti(root);
  loadWeb(root);
  loadTetapanAwal(root);
  loadKad(root);
  loadSaluran(root);
  return [
    'config: OK',
    `chain: ${r.nama} (${r.rantai_id})`,
    `attribution tag: ${mayTransact(r) ? 'set' : 'not set (no mainnet transactions allowed)'}`,
  ];
}

/** `verify`: one read client per configured node, so an empty answer from one node is retried on the next. */
export async function verify(root = REPO_ROOT): Promise<number> {
  const r = loadRantaian(root);
  const nod = r.rpc.map((u) => klienBaca(r, http(u, { timeout: 15_000 })) as unknown as Nod);
  return cetak(await sahkan(r, bacaBukti(root), nod));
}

/** `daftar [--kering]`: ERC-8004 registration from the agent wallet (src/rantaian/daftar-arahan.ts holds the checks). */
export async function daftarEjen(args: string[], root = REPO_ROOT): Promise<number> {
  try {
    return await arahanDaftar(args, {
      root,
      semakUrl: async (url) => {
        try {
          return (await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15_000) })).status;
        } catch {
          return 0;
        }
      },
      anggar: (r, kad) =>
        klienBaca(r).estimateContractGas({
          address: getAddress(r.registri_identiti),
          abi: ABI_REGISTRI,
          functionName: 'register',
          args: [kad.uri_kad],
          account: getAddress(r.dompet_ejen),
          dataSuffix: toDataSuffix((r.kod_atribusi as string).trim()),
        }),
      hantar: (r, kad) => daftar(bukaPenandatangan(r), klienBaca(r), r, kad.uri_kad),
      log: (s) => console.log(s),
      ralat: (s) => console.error(s),
    });
  } catch (e) {
    if (!(e instanceof PagarKunciError)) throw e;
    console.error(`daftar refused (${e.kod}): ${e.message}`);
    return 2;
  }
}

/**
 * `read-test --sandbox --user-id <id>` (posts) or `--username <name>` (profile), or `--smoke` (the
 * cheap `uji_sandbox` route from another provider, for when Instagram's provider is down): one paid read through the real payment path (buy sandbox, Celo
 * Sepolia test funds), one ledger line. Prints counts and the hash only, never captions (PRD K34).
 * A route the live catalogue marks `available: false` is not called (the gateway answers 404 for it) and writes no line.
 */
export async function bacaanUji(args: string[], root = REPO_ROOT, katalog?: Katalog): Promise<number> {
  const nilai = (f: string): string | undefined => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
  const userId = nilai('--user-id');
  const username = nilai('--username');
  const asap = args.includes('--smoke');
  const sah = asap ? true : userId ? /^\d+$/.test(userId) : username ? /^[A-Za-z0-9._]{1,30}$/.test(username) : false;
  if (!args.includes('--sandbox') || !sah) {
    console.error('read-test needs --sandbox and one of --user-id <digits>, --username <name> or --smoke (mainnet reads go through a run)');
    return 2;
  }
  const bajet = loadBajet(root);
  const folder = path.join(root, bajet.lejar.folder);
  const rahsia = rahsiaEnv(process.env, ['SELF_AGENT_PAY_API_KEY', 'SELARAS_EJEN_KEY', 'ANTHROPIC_API_KEY']);
  const semua = loadSumber(root);
  const sumber = asap && semua.uji_sandbox ? { ...semua, sumber: [semua.uji_sandbox] } : semua;
  const s = asap ? semua.uji_sandbox : semua.sumber.find((x) => x.peranan !== 'ujian-had' && x.laluan.includes(userId ? 'fetch-user-posts' : '/instagram/profile'));
  if (!s) throw new Error('no matching source in sumber.json');
  const tersedia = await (katalog ?? (await katalogHidup(semua.bayaran_pertama?.katalog ?? `${semua.gerbang_buy}/v1/catalog`)))(s.id);
  if (tersedia === false) {
    console.log(JSON.stringify({ jenis: null, sumber: s.id, hash: null, kod: 'available_false' }));
    return 1;
  }
  const kini = new Date();
  const hariIni = baca(folder).filter((b) => b.laman === 'contoh' && b.masa.startsWith(kini.toISOString().slice(0, 10)));
  const k = await bacaBerbayar(
    { bajet, sumber, rantaian: loadRantaian(root) },
    { ambil: ambilSebenar, jalan: jalanBuy(process.env, homeBuy(bajet.dompet_b, root)), av: avDariEnv(), tulis: (b) => tambah(folder, b, rahsia), kini: () => kini },
    {
      larian: `uji-${kini.toISOString()}`,
      laman: 'contoh',
      jenisLaman: 'contoh',
      sumberId: s.id,
      input: asap ? semua.uji_sandbox?.input : userId ? { queryParams: { user_id: userId, count: 3 } } : { username },
      larianHari: new Set(hariIni.map((b) => b.larian)).size + 1,
      sandbox: true,
      lejar: baca(folder),
    },
  );
  const pos = k.hasil?.jenis === 'bayar' && userId ? bacaPos(k.hasil.jawapan).pos.length : null;
  console.log(JSON.stringify({ jenis: k.baris.jenis, dompet: k.baris.dompet, jumlah: k.baris.jumlah ?? null, hash: k.baris.hash ?? null, kod: k.baris.kod ?? null, pos }));
  return k.baris.jenis === 'bayar' ? 0 : 1;
}

/**
 * `buy-import`: puts the agent key into the mainnet BUY_HOME for wallet B (decision 0014). Every guard of the key module
 * applies; it is meant to be run once on the host by whoever sets the live switch. Prints the address, never the key.
 */
export async function importBuy(root = REPO_ROOT): Promise<number> {
  const bajet = loadBajet(root);
  try {
    const h = await importKunciBuy(loadRantaian(root), bajet.dompet_b, homeBuy(bajet.dompet_b, root));
    console.log(JSON.stringify({ kod: h.kod, alamat: h.alamat, sepadan: h.sepadan }));
    if (h.kod !== 0) console.error(h.stderr);
    return h.kod === 0 && h.sepadan ? 0 : 1;
  } catch (e) {
    if (!(e instanceof PagarKunciError)) throw e;
    console.error(`buy-import refused (${e.kod}): ${e.message}`);
    return 2;
  }
}

export async function main(argv: string[]): Promise<number> {
  const cmd = argv[0] ?? 'help';
  if (cmd === '--version' || cmd === 'version') {
    console.log(version());
    return 0;
  }
  if (cmd === 'config') {
    for (const line of checkConfig()) console.log(line);
    return 0;
  }
  if (cmd === 'verify') return verify();
  if (cmd === 'daftar') return daftarEjen(argv.slice(1));
  if (cmd === 'agent-json') {
    console.log(JSON.stringify(kadEjen(loadKad(), loadRantaian()), null, 2));
    return 0;
  }
  if (cmd === 'read-test') return bacaanUji(argv.slice(1));
  if (cmd === 'serve') return hidangkan();
  if (cmd === 'larian') {
    if (!argv.includes('--semua')) {
      console.error('larian needs --semua (every site in config/laman)');
      return 2;
    }
    const h = await jalanSemua({ env: process.env, kini: () => new Date() });
    for (const l of h.laman) console.log(JSON.stringify(l));
    return h.rc;
  }
  if (cmd === 'contoh-akaun') return akaunContoh(argv.slice(1));
  if (cmd === 'hidup-contoh') return arahanHidupContoh(process.env);
  if (cmd === 'buy-import') return importBuy();
  if (cmd === 'bayar-pertama') return arahanBayarPertama(argv.slice(1));
  if (cmd === 'ukur-had') return arahanUkurHad(argv.slice(1));
  if (cmd === 'tukar') return arahanTukar(argv.slice(1));
  if (cmd === 'test-results') return arahanKeputusan(argv.slice(1));
  console.log('usage: selaras <version|config|verify|daftar [--kering]|agent-json|serve|larian --semua|contoh-akaun --email <e> --out <file>|hidup-contoh|read-test --sandbox --user-id <id>|--username <name>|--smoke|buy-import|bayar-pertama [--kering] [--input <file>]|ukur-had [--kering]|tukar [--kering]|test-results [--vitest <report.json>] [--out <file>]>');
  return cmd === 'help' || cmd === '--help' ? 0 : 2;
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invoked.endsWith(`${path.sep}cli.js`) || invoked.endsWith(`${path.sep}cli.ts`)) {
  main(process.argv.slice(2)).then(
    (rc) => {
      process.exitCode = rc;
    },
    (err: unknown) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 2;
    },
  );
}
