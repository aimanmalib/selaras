// Regression: /bukti looks for proof files (config/bukti.json `syarat.fail`) inside the running image. The image once
// left out docs/ entirely, so the live proof page said "Not yet recorded" even after a proof file was committed.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const baca = (f: string): string => readFileSync(path.join(root, f), 'utf8');

/** Last matching .dockerignore rule wins (Docker semantics for plain paths and their parents). */
function diabaikan(rel: string, peraturan: string[]): boolean {
  let keluar = false;
  for (const r of peraturan) {
    const neg = r.startsWith('!');
    const corak = (neg ? r.slice(1) : r).replace(/\/$/, '');
    if (rel === corak || rel.startsWith(corak + '/')) keluar = !neg;
  }
  return keluar;
}

describe('deploy image carries the proof files /bukti checks', () => {
  const bukti = JSON.parse(baca('config/bukti.json')) as { baris: { syarat: { fail?: string } }[] };
  const fail = bukti.baris.map((b) => b.syarat.fail).filter((f): f is string => typeof f === 'string');
  const peraturan = baca('.dockerignore').split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));
  const salinan = [...baca('deploy/Dockerfile').matchAll(/^COPY (?!--from)(\S+) \.\/(\S+)$/gm)].map((m) => m[1] as string);

  it('has file-based proof rows to check', () => {
    expect(fail.length).toBeGreaterThan(0);
  });

  it.each(fail)('%s is copied into the image and not excluded by .dockerignore', (f) => {
    expect(salinan.some((c) => f === c || f.startsWith(c + '/'))).toBe(true);
    expect(diabaikan(f, peraturan)).toBe(false);
  });
});
