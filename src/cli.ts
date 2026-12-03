#!/usr/bin/env node
// Command line entry. Later slices add `larian` (a run), `undur` (roll back) and `verify`.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadBajet, loadJadual, loadModel, loadRantaian, loadSumber, loadLaman, loadPeti, mayTransact } from './config.js';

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
  return [
    'config: OK',
    `chain: ${r.nama} (${r.rantai_id})`,
    `attribution tag: ${mayTransact(r) ? 'set' : 'not set (no mainnet transactions allowed)'}`,
  ];
}

export function main(argv: string[]): number {
  const cmd = argv[0] ?? 'help';
  if (cmd === '--version' || cmd === 'version') {
    console.log(version());
    return 0;
  }
  if (cmd === 'config') {
    for (const line of checkConfig()) console.log(line);
    return 0;
  }
  console.log('usage: selaras <version|config>');
  return cmd === 'help' || cmd === '--help' ? 0 : 2;
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invoked.endsWith(`${path.sep}cli.js`) || invoked.endsWith(`${path.sep}cli.ts`)) {
  process.exitCode = main(process.argv.slice(2));
}
