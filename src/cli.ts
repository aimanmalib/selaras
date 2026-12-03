#!/usr/bin/env node
// Command line entry. Later slices add `larian` (a run) and `undur` (roll back).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadBajet, loadJadual, loadKad, loadModel, loadRantaian, loadSumber, loadLaman, loadPeti, mayTransact } from './config.js';
import { kadEjen } from './rantaian/identiti.js';
import { klienBaca } from './rantaian/klien.js';
import { bacaBukti, cetak, sahkan, type Nod } from './rantaian/sahkan.js';
import { http } from 'viem';
import { bacaBerbayar } from './bayar/bayar.js';
import { ambilSebenar, avDariEnv, jalanBuy } from './bayar/hos.js';
import { baca, rahsiaEnv, tambah } from './lejar/lejar.js';
import { bacaPos } from './sumber/instagram.js';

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
  loadKad(root);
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

/**
 * `read-test --sandbox --user-id <id>`: one paid posts read through the real payment path (buy sandbox, Celo
 * Sepolia test funds), one ledger line. Prints counts and the hash only, never captions (PRD K34).
 */
export async function bacaanUji(args: string[], root = REPO_ROOT): Promise<number> {
  const i = args.indexOf('--user-id');
  const userId = i >= 0 ? args[i + 1] : undefined;
  if (!args.includes('--sandbox') || !userId || !/^\d+$/.test(userId)) {
    console.error('read-test needs --sandbox and a numeric --user-id (mainnet reads go through a run, not this command)');
    return 2;
  }
  const bajet = loadBajet(root);
  const folder = path.join(root, bajet.lejar.folder);
  const rahsia = rahsiaEnv(process.env, ['SELF_AGENT_PAY_API_KEY', 'SELARAS_EJEN_KEY', 'ANTHROPIC_API_KEY']);
  const sumber = loadSumber(root);
  const s = sumber.sumber.find((x) => x.peranan !== 'ujian-had' && x.laluan.includes('fetch-user-posts'));
  if (!s) throw new Error('no posts source in sumber.json');
  const kini = new Date();
  const hariIni = baca(folder).filter((b) => b.laman === 'contoh' && b.masa.startsWith(kini.toISOString().slice(0, 10)));
  const k = await bacaBerbayar(
    { bajet, sumber, rantaian: loadRantaian(root) },
    { ambil: ambilSebenar, jalan: jalanBuy(), av: avDariEnv(), tulis: (b) => tambah(folder, b, rahsia), kini: () => kini },
    {
      larian: `uji-${kini.toISOString()}`,
      laman: 'contoh',
      jenisLaman: 'contoh',
      sumberId: s.id,
      input: { queryParams: { user_id: userId, count: 3 } },
      larianHari: new Set(hariIni.map((b) => b.larian)).size + 1,
      sandbox: true,
      lejar: baca(folder),
    },
  );
  const pos = k.hasil?.jenis === 'bayar' ? bacaPos(k.hasil.jawapan).pos.length : null;
  console.log(JSON.stringify({ jenis: k.baris.jenis, dompet: k.baris.dompet, jumlah: k.baris.jumlah ?? null, hash: k.baris.hash ?? null, kod: k.baris.kod ?? null, pos }));
  return k.baris.jenis === 'bayar' ? 0 : 1;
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
  if (cmd === 'agent-json') {
    console.log(JSON.stringify(kadEjen(loadKad(), loadRantaian()), null, 2));
    return 0;
  }
  if (cmd === 'read-test') return bacaanUji(argv.slice(1));
  console.log('usage: selaras <version|config|verify|agent-json|read-test --sandbox --user-id <id>>');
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
