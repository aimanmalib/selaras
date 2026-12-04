// Real runners for the host: global fetch, and the buy CLI found through SELARAS_BUY_BIN. BUY_HOME is always set
// here from config/bajet.json (decision 0014): `--sandbox` calls use the sandbox folder with no new guard; every other
// call is mainnet, so it needs the live switch and a mainnet folder that is not the sandbox one. Nothing here reads a key file.
import { execFile } from 'node:child_process';
import path from 'node:path';
import type { HomeBuy } from '../config.js';
import { PagarKunciError, pagarHidup } from '../rantaian/tandatangan.js';
import type { Ambil } from './dompet-a.js';
import type { Jalan } from './dompet-b.js';

export const ambilSebenar: Ambil = async (url, init) => {
  const j = await fetch(url, init);
  return { status: j.status, text: () => j.text() };
};

/**
 * The mainnet BUY_HOME, after the guards: dry run and missing live switch refuse first, then a mainnet folder equal to
 * the sandbox one. Used by every mainnet buy call and by buy-import, before anything runs.
 */
export function homeMainnet(env: NodeJS.ProcessEnv, homes: HomeBuy): string {
  pagarHidup(env, true); // PAGAR:hidup-buy
  if (path.resolve(homes.mainnet) === path.resolve(homes.sandbox)) throw new PagarKunciError('buy_home_sama', 'the mainnet BUY_HOME is the sandbox folder'); // PAGAR:buy-home
  return homes.mainnet;
}

export function jalanBuy(env: NodeJS.ProcessEnv, homes: HomeBuy): Jalan {
  const bin = env.SELARAS_BUY_BIN;
  if (!bin) throw new Error('SELARAS_BUY_BIN is not set (path to the buy CLI)');
  return (args) => {
    // argsB and argsHadHarian put --sandbox first; anything else is a mainnet call.
    const home = args[0] === '--sandbox' ? homes.sandbox : homeMainnet(env, homes);
    return new Promise((selesai) => {
      execFile(bin, [...args], { env: { ...env, BUY_HOME: home }, timeout: 120_000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
        const kod = err ? (typeof err.code === 'number' ? err.code : 1) : 0;
        selesai({ kod, stdout: String(stdout), stderr: String(stderr) });
      });
    });
  };
}

/** Wallet A credentials from the environment, or null when the owner has not set up Agent Vault yet. */
export function avDariEnv(env: NodeJS.ProcessEnv = process.env): { kunciApi: string; kad: string } | null {
  const kunciApi = env.SELF_AGENT_PAY_API_KEY;
  const kad = env.SELARAS_AV_WALLET;
  return kunciApi && kad ? { kunciApi, kad } : null;
}
