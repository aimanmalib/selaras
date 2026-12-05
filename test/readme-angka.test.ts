import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Public numbers come from docs/TEST-RESULTS.md only (R11). The READMEs quote
// the unit-test count; this keeps the quote equal to the generated file.
const baca = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

function angka(teks: string, corak: RegExp, nama: string): { lulus: number; fail: number } {
  const m = corak.exec(teks);
  if (!m) throw new Error(`${nama}: test-count sentence missing`);
  return { lulus: Number(m[1]), fail: Number(m[2]) };
}

const sumber = () =>
  angka(baca('docs/TEST-RESULTS.md'), /^(\d+) passed, \d+ failed, in (\d+) files/m, 'TEST-RESULTS.md');

describe('README test count', () => {
  it('README.md quotes the generated figures', () => {
    expect(angka(baca('README.md'), /(\d+) unit tests\s+pass in (\d+) files/, 'README.md')).toEqual(sumber());
  });

  it('README.ms.md quotes the generated figures', () => {
    expect(angka(baca('README.ms.md'), /(\d+) ujian unit lulus\s+dalam (\d+) fail/, 'README.ms.md')).toEqual(
      sumber(),
    );
  });
});
