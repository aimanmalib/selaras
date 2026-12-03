// Real runners for the host: global fetch, and the buy CLI found through SELARAS_BUY_BIN (BUY_HOME comes from the
// environment the host wrapper sets). Nothing here reads a key file.
import { execFile } from 'node:child_process';
import type { Ambil } from './dompet-a.js';
import type { Jalan } from './dompet-b.js';

export const ambilSebenar: Ambil = async (url, init) => {
  const j = await fetch(url, init);
  return { status: j.status, text: () => j.text() };
};

export function jalanBuy(env: NodeJS.ProcessEnv = process.env): Jalan {
  const bin = env.SELARAS_BUY_BIN;
  if (!bin) throw new Error('SELARAS_BUY_BIN is not set (path to the buy CLI)');
  return (args) =>
    new Promise((selesai) => {
      execFile(bin, [...args], { env, timeout: 120_000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
        const kod = err ? (typeof err.code === 'number' ? err.code : 1) : 0;
        selesai({ kod, stdout: String(stdout), stderr: String(stderr) });
      });
    });
}

/** Wallet A credentials from the environment, or null when the owner has not set up Agent Vault yet. */
export function avDariEnv(env: NodeJS.ProcessEnv = process.env): { kunciApi: string; kad: string } | null {
  const kunciApi = env.SELF_AGENT_PAY_API_KEY;
  const kad = env.SELARAS_AV_WALLET;
  return kunciApi && kad ? { kunciApi, kad } : null;
}
