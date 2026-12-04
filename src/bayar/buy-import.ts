// Imports the agent key into the mainnet BUY_HOME so wallet B can pay (decision 0014). The key is opened only through
// src/rantaian/tandatangan.ts and goes to `buy setup --import` on stdin: never an argument, never an environment
// variable, never printed. No overwrite flag is passed, so buy refuses an account name that already exists.
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync } from 'node:fs';
import type { Bajet, HomeBuy, Rantaian } from '../config.js';
import { kunciEjenUntukImportBuy, type PilihanKunci } from '../rantaian/tandatangan.js';
import { homeMainnet } from './hos.js';

export interface HasilImport {
  kod: number;
  /** The address buy printed, or null when none was found. */
  alamat: string | null;
  /** True when that address is dompet_ejen in config/rantaian.json. */
  sepadan: boolean;
  stderr: string;
}

const ALAMAT = /0x[0-9a-fA-F]{40}/;

export function argsImport(b: Pick<Bajet['dompet_b'], 'akaun'>): string[] {
  return ['setup', '--import', '--name', b.akaun, '--network', 'mainnet'];
}

export async function importKunciBuy(
  r: Rantaian,
  b: Pick<Bajet['dompet_b'], 'akaun'>,
  homes: HomeBuy,
  p: PilihanKunci = {},
): Promise<HasilImport> {
  const env = p.env ?? process.env;
  const bin = env.SELARAS_BUY_BIN;
  if (!bin) throw new Error('SELARAS_BUY_BIN is not set (path to the buy CLI)');
  const home = homeMainnet(env, homes);
  const kunci = kunciEjenUntukImportBuy(r, p);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  chmodSync(home, 0o700);
  const sorok = (t: string): string => t.split(kunci).join('[key]').split(kunci.slice(2)).join('[key]');
  const anak = spawn(bin, argsImport(b), {
    env: { PATH: env.PATH ?? '/usr/bin:/bin', HOME: env.HOME ?? '', BUY_HOME: home, BUY_KEYSTORE_BACKEND: 'file' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  anak.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
  anak.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
  const kod = await new Promise<number>((selesai) => {
    anak.on('error', () => selesai(1));
    anak.on('close', (k) => selesai(k ?? 1));
    anak.stdin.on('error', () => undefined);
    anak.stdin.end(`${kunci}\n`);
  });
  const alamat = sorok(stdout).match(ALAMAT)?.[0] ?? null;
  return { kod, alamat, sepadan: alamat !== null && alamat.toLowerCase() === r.dompet_ejen.toLowerCase(), stderr: sorok(stderr).slice(-2000) };
}
