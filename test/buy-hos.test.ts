// Wallet B on the host (decision 0014): BUY_HOME is set by the code, the sandbox path is unchanged, every mainnet
// buy call needs the live switch, and buy-import pipes a guarded key on stdin. The buy binary here is a fake script
// in a temp folder that records what it was given; keys are generated per run. Nothing reaches a network.
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { argsImport, importKunciBuy } from '../src/bayar/buy-import.js';
import { argsB, argsHadHarian } from '../src/bayar/dompet-b.js';
import { jalanBuy } from '../src/bayar/hos.js';
import { REPO_ROOT, checkBajet, homeBuy, loadBajet, loadRantaian, type Bajet, type HomeBuy } from '../src/config.js';
import { PagarKunciError } from '../src/rantaian/tandatangan.js';

const kunci = generatePrivateKey();
const akaun = privateKeyToAccount(kunci);
const folder = mkdtempSync(path.join(os.tmpdir(), 'selaras-buy-'));
const laluanKunci = path.join(folder, 'ejen.key');
writeFileSync(laluanKunci, `${kunci}\n`, { mode: 0o600 });
const rekod = path.join(folder, 'rekod.json');
const bin = path.join(folder, 'buy');
writeFileSync(
  bin,
  `#!${process.execPath}
const fs = require('node:fs');
const crypto = require('node:crypto');
const argv = process.argv.slice(2);
const tulis = (stdin) => fs.writeFileSync(${JSON.stringify(rekod)}, JSON.stringify({
  argv, buyHome: process.env.BUY_HOME ?? null, backend: process.env.BUY_KEYSTORE_BACKEND ?? null,
  adaImportKey: 'BUY_IMPORT_KEY' in process.env, stdinSha: stdin === null ? null : crypto.createHash('sha256').update(stdin).digest('hex'),
}));
if (argv[0] === 'setup') {
  let d = '';
  process.stdin.on('data', (c) => (d += c));
  process.stdin.on('end', () => { tulis(d); console.log('imported account: ${akaun.address}'); });
} else { tulis(null); console.log('{"ok":true}'); }
`,
  { mode: 0o755 },
);

const bajet: Bajet['dompet_b'] = { ...loadBajet().dompet_b, akaun: 'utama', akaun_sandbox: 'ujian' };
const homes: HomeBuy = { mainnet: path.join(folder, 'home-mainnet'), sandbox: path.join(folder, 'home-sandbox') };
const asas = { SELARAS_BUY_BIN: bin, PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: folder };
const HIDUP = { SELARAS_HIDUP: '1' };
const mainnet = argsB(bajet, { url: 'https://gateway.usebuy.ai/v1/r', kaedah: 'GET', maks: 0.005, sandbox: false });
const r = () => ({ ...loadRantaian(), dompet_ejen: akaun.address });

beforeEach(() => rmSync(rekod, { force: true }));
afterEach(() => vi.unstubAllEnvs());
afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function ralat(f: () => unknown): Promise<PagarKunciError> {
  try {
    await f();
  } catch (e) {
    if (e instanceof PagarKunciError) return e;
    throw e;
  }
  throw new Error('expected a PagarKunciError');
}
const dibaca = () => JSON.parse(readFileSync(rekod, 'utf8')) as Record<string, unknown>;
function pengintip() {
  const panggil: string[] = [];
  return { panggil, baca: (p: string) => (panggil.push(p), readFileSync(p, 'utf8')) };
}

describe('jalanBuy', () => {
  it('runs sandbox calls under the dry-run flag with the sandbox BUY_HOME, whatever the inherited one says', async () => {
    const h = await jalanBuy({ ...asas, BUY_HOME: homes.mainnet }, homes)(argsHadHarian(bajet, true));
    expect(h.kod).toBe(0);
    expect(dibaca()).toMatchObject({ buyHome: homes.sandbox, argv: argsHadHarian(bajet, true) });
  });

  it('refuses a mainnet call without the live switch, before buy runs', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const e = await ralat(() => jalanBuy(asas, homes)(mainnet));
    expect(e.kod).toBe('hidup_perlu');
    expect(existsSync(rekod)).toBe(false);
  });

  it('refuses a mainnet call in a dry run even with the live switch', async () => {
    const e = await ralat(() => jalanBuy({ ...asas, ...HIDUP }, homes)(argsHadHarian(bajet, false)));
    expect(e.kod).toBe('kering');
    expect(existsSync(rekod)).toBe(false);
  });

  it('sets the mainnet BUY_HOME over an inherited sandbox one when live', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const h = await jalanBuy({ ...asas, ...HIDUP, BUY_HOME: homes.sandbox }, homes)(mainnet);
    expect(h.kod).toBe(0);
    expect(dibaca()).toMatchObject({ buyHome: homes.mainnet, argv: mainnet });
  });

  it('refuses when the mainnet BUY_HOME is the sandbox folder', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const sama = { mainnet: homes.sandbox, sandbox: `${homes.sandbox}/` };
    const e = await ralat(() => jalanBuy({ ...asas, ...HIDUP }, sama)(mainnet));
    expect(e.kod).toBe('buy_home_sama');
    expect(existsSync(rekod)).toBe(false);
  });
});

describe('importKunciBuy', () => {
  const p = (env: NodeJS.ProcessEnv, s = pengintip()) => ({ env, laluan: laluanKunci, baca: s.baca });

  it('refuses in a dry run before the key is read or buy runs', async () => {
    const s = pengintip();
    const e = await ralat(() => importKunciBuy(r(), bajet, homes, p({ ...asas, ...HIDUP }, s)));
    expect(e.kod).toBe('kering');
    expect(s.panggil).toHaveLength(0);
    expect(existsSync(rekod)).toBe(false);
  });

  it('refuses without the live switch before the key is read', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const s = pengintip();
    const e = await ralat(() => importKunciBuy(r(), bajet, homes, p(asas, s)));
    expect(e.kod).toBe('hidup_perlu');
    expect(s.panggil).toHaveLength(0);
    expect(existsSync(rekod)).toBe(false);
  });

  it('pipes the key on stdin to buy setup --import, no overwrite flag, key never in env or output', async () => {
    vi.stubEnv('SELARAS_KERING', '');
    const s = pengintip();
    const h = await importKunciBuy(r(), bajet, homes, p({ ...asas, ...HIDUP, BUY_IMPORT_KEY: 'x' }, s));
    expect(s.panggil).toEqual([laluanKunci]);
    const d = dibaca();
    expect(d.argv).toEqual(['setup', '--import', '--name', 'utama', '--network', 'mainnet']);
    expect(d.argv).not.toContain('--force');
    expect(d).toMatchObject({ buyHome: homes.mainnet, backend: 'file', adaImportKey: false });
    expect(d.stdinSha).toBe(createHash('sha256').update(`${kunci}\n`).digest('hex'));
    expect(statSync(homes.mainnet).mode & 0o777).toBe(0o700);
    expect(h).toMatchObject({ kod: 0, alamat: akaun.address, sepadan: true });
    expect(JSON.stringify(h)).not.toContain(kunci.slice(2));
  });

  it('builds the import arguments from config', () => {
    expect(argsImport(bajet)).toEqual(['setup', '--import', '--name', 'utama', '--network', 'mainnet']);
  });
});

describe('dompet_b BUY_HOME config', () => {
  const asal = loadBajet();
  const dengan = (db: Record<string, unknown>) => ({ ...asal, dompet_b: { ...asal.dompet_b, ...db } });

  it('resolves the sandbox folder from the repository and the mainnet one from the home folder', () => {
    expect(homeBuy({ home: '~/m', home_sandbox: 'dalaman/s' }, '/repo', '/rumah')).toEqual({ mainnet: '/rumah/m', sandbox: '/repo/dalaman/s' });
  });

  it('keeps the mainnet folder outside the repository and apart from the sandbox one', () => {
    expect(() => checkBajet(dengan({ home: undefined }))).toThrow(/home/);
    expect(() => checkBajet(dengan({ home: 'relatif/home' }))).toThrow(/home/);
    expect(() => checkBajet(dengan({ home: path.join(REPO_ROOT, 'dalaman', 'm') }))).toThrow(/outside the repository/);
    expect(() => checkBajet(dengan({ home: '/srv/buy', home_sandbox: '/srv/buy' }))).toThrow(/different/);
    const h = homeBuy(asal.dompet_b);
    expect(h.sandbox).toBe(path.join(REPO_ROOT, 'dalaman', 'pasang', 'buy-home'));
    expect(h.mainnet.startsWith(REPO_ROOT)).toBe(false);
  });
});
