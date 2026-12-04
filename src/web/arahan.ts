// CLI commands for the web app: `serve` and the one-time install step `contoh-akaun`.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../config.js';
import { tokenRawak } from './kunci.js';
import { binaApp, binaKonteks } from './pelayan.js';

export async function hidangkan(): Promise<number> {
  const k = binaKonteks();
  const app = binaApp(k);
  const port = Number(process.env.PORT ?? k.web.port);
  await app.listen({ port, host: k.web.host });
  console.log(`selaras web on ${k.web.host}:${port}`);
  return new Promise<number>(() => undefined);
}

/**
 * Creates the demo shop's account. The new password goes ONCE to a 0600 file outside the repo for the owner's helper to
 * copy into Agent Vault (PRD 5.2); only its scrypt hash is kept in state. The agent process never reads that file.
 */
export async function akaunContoh(argv: string[]): Promise<number> {
  const ambil = (nama: string) => {
    const i = argv.indexOf(nama);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const emel = ambil('--email');
  const keluar = ambil('--out');
  if (!emel || !keluar || !emel.includes('@')) {
    console.error('usage: selaras contoh-akaun --email <address> --out <file outside the repo>');
    return 2;
  }
  const penuh = path.resolve(keluar);
  if (penuh.startsWith(REPO_ROOT + path.sep) && !penuh.startsWith(path.join(REPO_ROOT, 'dalaman') + path.sep)) {
    console.error('refusing to write a password inside the published repo');
    return 2;
  }
  if (existsSync(penuh)) {
    console.error(`${penuh} already exists; delete it after copying, then run again`);
    return 2;
  }
  const kata = tokenRawak(18);
  const k = binaKonteks();
  await k.stor.tetapkanAkaun(emel, kata);
  writeFileSync(penuh, `email=${emel}\npassword=${kata}\n`, { mode: 0o600, flag: 'wx' });
  console.log(`account set for ${emel}; password written to ${penuh} (0600). Copy it into Agent Vault, then delete the file.`);
  return 0;
}
