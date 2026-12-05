// `selaras test-results [--vitest <report.json>] [--out <file>]`: writes docs/TEST-RESULTS.md (or stdout) from the ledger.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadBajet, loadLaman } from '../config.js';
import { senaraiLaman } from '../ejen/jalan.js';
import { baca } from './lejar.js';
import { markdownKeputusan, ujianDariVitest } from './keputusan.js';

function nilai(argv: readonly string[], nama: string): string | undefined {
  const i = argv.indexOf(nama);
  return i >= 0 ? argv[i + 1] : undefined;
}

export function arahanKeputusan(argv: readonly string[], root = REPO_ROOT, kini = new Date()): number {
  const laman = senaraiLaman(root).map((id) => loadLaman(id, root));
  const berpandu = laman.find((l) => l.pandu !== undefined);
  if (berpandu?.pandu === undefined) {
    console.error('test-results: no site in config/laman has an adapter block (pandu)');
    return 2;
  }
  const vitest = nilai(argv, '--vitest');
  const ujian = vitest === undefined ? null : ujianDariVitest(JSON.parse(readFileSync(vitest, 'utf8')) as unknown);
  if (vitest !== undefined && ujian === null) {
    console.error(`test-results: ${vitest} is not a Vitest JSON report`);
    return 2;
  }
  const md = markdownKeputusan({
    baris: baca(path.resolve(root, loadBajet(root).lejar.folder)),
    lamanContoh: new Set(laman.filter((l) => l.jenis === 'contoh').map((l) => l.id)),
    pandu: berpandu.pandu,
    ujian,
    dijana: kini.toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
  });
  const out = nilai(argv, '--out');
  if (out === undefined) process.stdout.write(md);
  else writeFileSync(out, md);
  return 0;
}
