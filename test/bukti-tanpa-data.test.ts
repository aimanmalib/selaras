// The proof files are public. They hold payment fields, hashes and Agent Vault's own answers, never the seller's
// data about other people's accounts: no captions, no image links (JURI-P2 JC3). The spending-rule test reads the
// studio's own account, not someone else's.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSumber } from '../src/config.js';

const akar = path.resolve(import.meta.dirname, '..');
const DATA_ORANG = /"caption"|\\"caption\\"|cdninstagram|fbcdn|display_url/i;

function failJson(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(folder, e.name);
    if (e.isDirectory()) return failJson(p);
    return e.name.endsWith('.json') ? [p] : [];
  });
}

describe('public proof files', () => {
  const fail = failJson(path.join(akar, 'docs/proof'));

  it('finds the proof files', () => {
    expect(fail.length).toBeGreaterThan(0);
  });

  it.each(fail.map((f) => [path.relative(akar, f)]))('%s holds no caption or image link', (f) => {
    expect(readFileSync(path.join(akar, f), 'utf8')).not.toMatch(DATA_ORANG);
  });

  it('runs the spending-rule test against the studio account', () => {
    const s = loadSumber(akar).sumber.find((x) => x.peranan === 'ujian-had');
    const nama = (s?.input_lalai as { queryParams?: { username?: string } } | undefined)?.queryParams?.username;
    expect(nama).toBeTruthy();
    expect(nama).not.toBe('celo');
  });
});
