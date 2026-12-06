// Static files from public/, loaded once at start. Each URL carries a content hash (?v=) so Cloudflare's 4-hour cache
// on .css/.js never serves an old file after a deploy.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const JENIS: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

export interface Aset {
  isi: Buffer;
  jenis: string;
  versi: string;
}

export function muatAset(folder: string): Map<string, Aset> {
  const peta = new Map<string, Aset>();
  const jalan = (dir: string): void => {
    for (const nama of readdirSync(dir)) {
      const penuh = path.join(dir, nama);
      if (statSync(penuh).isDirectory()) {
        jalan(penuh);
        continue;
      }
      const jenis = JENIS[path.extname(nama).toLowerCase()];
      if (!jenis) continue;
      const isi = readFileSync(penuh);
      const kunci = '/' + path.relative(folder, penuh).split(path.sep).join('/');
      peta.set(kunci, { isi, jenis, versi: createHash('sha256').update(isi).digest('hex').slice(0, 10) });
    }
  };
  jalan(folder);
  return peta;
}

/** "/app.css" → "/app.css?v=<hash>"; unknown files throw so a typo fails the test, not the visitor. */
export function urlAset(peta: Map<string, Aset>, kunci: string): string {
  const a = peta.get(kunci);
  if (!a) throw new Error(`unknown asset ${kunci}`);
  return `${kunci}?v=${a.versi}`;
}
