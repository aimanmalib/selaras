#!/usr/bin/env node
// Command line entry. Later slices add `larian` (a run) and `undur` (roll back).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadBajet, loadJadual, loadKad, loadModel, loadRantaian, loadSumber, loadLaman, loadPeti, mayTransact } from './config.js';
import { kadEjen } from './rantaian/identiti.js';
import { klienBaca } from './rantaian/klien.js';
import { bacaBukti, cetak, sahkan, type Nod } from './rantaian/sahkan.js';
import { http } from 'viem';

export function version(root = REPO_ROOT): string {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };
  return pkg.version;
}

/** Load and check every config file; returns lines to print. Throws ConfigError on the first bad file. */
export function checkConfig(root = REPO_ROOT): string[] {
  const r = loadRantaian(root);
  loadBajet(root);
  loadSumber(root);
  loadModel(root);
  loadJadual(root);
  loadLaman('contoh', root);
  loadPeti(root);
  loadKad(root);
  return [
    'config: OK',
    `chain: ${r.nama} (${r.rantai_id})`,
    `attribution tag: ${mayTransact(r) ? 'set' : 'not set (no mainnet transactions allowed)'}`,
  ];
}

/** `verify`: one read client per configured node, so an empty answer from one node is retried on the next. */
export async function verify(root = REPO_ROOT): Promise<number> {
  const r = loadRantaian(root);
  const nod = r.rpc.map((u) => klienBaca(r, http(u, { timeout: 15_000 })) as unknown as Nod);
  return cetak(await sahkan(r, bacaBukti(root), nod));
}

export async function main(argv: string[]): Promise<number> {
  const cmd = argv[0] ?? 'help';
  if (cmd === '--version' || cmd === 'version') {
    console.log(version());
    return 0;
  }
  if (cmd === 'config') {
    for (const line of checkConfig()) console.log(line);
    return 0;
  }
  if (cmd === 'verify') return verify();
  if (cmd === 'agent-json') {
    console.log(JSON.stringify(kadEjen(loadKad(), loadRantaian()), null, 2));
    return 0;
  }
  console.log('usage: selaras <version|config|verify|agent-json>');
  return cmd === 'help' || cmd === '--help' ? 0 : 2;
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invoked.endsWith(`${path.sep}cli.js`) || invoked.endsWith(`${path.sep}cli.ts`)) {
  main(process.argv.slice(2)).then(
    (rc) => {
      process.exitCode = rc;
    },
    (err: unknown) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 2;
    },
  );
}
