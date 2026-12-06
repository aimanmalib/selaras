// docs/TEST-RESULTS.md from the ledger (REDTEAM R10, PRD H9): three machine figures and nothing estimated by hand.
// 1. time from an Instagram post to the verified website change, per job;
// 2. the manual steps a person no longer does, counted from the site adapter config;
// 3. days a real site went without an announced notice, before and after the agent.
// Demo-shop and sandbox lines never count towards the figures.
import type { PanduLaman } from '../laman/pandu-jenis.js';
import type { Baris } from './lejar.js';

export interface Sela {
  kerja: string;
  laman: string;
  masa_pos: string;
  masa_sah: string;
  minit: number;
}

export interface Ujian {
  fail: number;
  lulus: number;
  gagal: number;
}

export interface InputKeputusan {
  baris: readonly Baris[];
  /** Site ids whose rows are demo data (config/laman jenis "contoh"). */
  lamanContoh: ReadonlySet<string>;
  /** Adapter block of the site the step count is taken from. */
  pandu: PanduLaman;
  ujian: Ujian | null;
  dijana: string;
}

const benar = (b: Baris, contoh: ReadonlySet<string>) => b.sandbox !== true && !contoh.has(b.laman);

/**
 * Payments and refusals are real money on Celo mainnet whichever site the read was for, so only sandbox and testnet rows are
 * left out of those counts. Demo-shop rows stay out of the saving figures and the real-site change count.
 */
const mainnet = (b: Baris) => b.sandbox !== true && (b.rangkaian === undefined || b.rangkaian === 'celo');

/** Post → verified change, joined through cadangan.sumber (post id) and sah.kerja (cadangan id). Undo jobs are skipped. */
export function selaPosKeLaman(baris: readonly Baris[], contoh: ReadonlySet<string>): Sela[] {
  const pos = new Map<string, string>();
  const cadangan = new Map<string, string>();
  for (const b of baris) {
    if (!benar(b, contoh)) continue;
    if (b.jenis === 'pos' && typeof b.pos === 'string' && typeof b.masa_pos === 'string') pos.set(b.pos, b.masa_pos);
    if (b.jenis === 'cadangan' && typeof b.sumber === 'string') cadangan.set(b.id, b.sumber);
  }
  const out: Sela[] = [];
  for (const b of baris) {
    if (!benar(b, contoh) || b.jenis !== 'sah' || typeof b.kerja !== 'string') continue;
    const sumber = cadangan.get(b.kerja);
    const masaPos = sumber === undefined ? undefined : pos.get(sumber);
    if (masaPos === undefined) continue;
    const minit = (Date.parse(b.masa) - Date.parse(masaPos)) / 60000;
    if (!Number.isFinite(minit) || minit < 0) continue;
    out.push({ kerja: b.kerja, laman: b.laman, masa_pos: masaPos, masa_sah: b.masa, minit: Math.round(minit) });
  }
  return out;
}

/** The steps a person would do by hand for one change, one per adapter action. */
export function langkahManual(p: PanduLaman): string[] {
  const out = [`sign in to the admin (${p.log_masuk.laluan})`];
  if (p.tab !== null) out.push('open the tab that holds the field');
  for (const [slot, bahasa] of Object.entries(p.medan)) {
    for (const kod of Object.keys(bahasa)) out.push(`type the ${slot} in ${kod === 'ms' ? 'Malay' : kod === 'en' ? 'English' : kod}`);
  }
  out.push('save');
  out.push(`check the public page (${p.api_awam})`);
  return out;
}

/** Days with a change that exists on Instagram but not yet on the site, summed over verified jobs (rounded up per job). */
export function hariTanpaNotis(sela: readonly Sela[]): number {
  return sela.reduce((n, s) => n + Math.ceil(s.minit / 1440), 0);
}

const TIADA = 'Not yet measured: no verified change on a real site in the ledger.';

export function markdownKeputusan(i: InputKeputusan): string {
  const sela = selaPosKeLaman(i.baris, i.lamanContoh);
  const langkah = langkahManual(i.pandu);
  const bayar = i.baris.filter((b) => mainnet(b) && b.jenis === 'bayar' && typeof b.hash === 'string').length;
  const had = i.baris.filter((b) => mainnet(b) && b.jenis === 'ditolak-had').length;
  const ujianHad = i.baris.filter((b) => mainnet(b) && b.jenis === 'bayar' && typeof b.hash === 'string' && b.ujian_had === true).length;
  const l: string[] = [
    '# Test results',
    '',
    `Generated ${i.dijana} by \`node dist/cli.js test-results\` from the ledger (\`state/lejar/\`) and the site adapter config.`,
    'Do not edit by hand: run the command again. Sandbox and testnet rows are left out of every figure; demo-shop rows are left',
    'out of the saving figures and the real-site change count, but a mainnet payment made for the demo shop is still counted.',
    '',
    '## Unit tests',
    '',
    i.ujian === null
      ? 'Not recorded in this run (pass `--vitest <report.json>` from `npx vitest run --reporter=json`).'
      : `${i.ujian.lulus} passed, ${i.ujian.gagal} failed, in ${i.ujian.fail} files (Vitest).`,
    '',
    '## Ledger',
    '',
    `- x402 paid reads on Celo mainnet with a transaction hash: ${bayar}`,
    `- payments refused by the Agent Vault spending limit: ${had}`,
    `- verified changes on a real site: ${i.baris.filter((b) => benar(b, i.lamanContoh) && b.jenis === 'sah').length}`,
    '',
    `Of the paid reads, ${ujianHad} ${ujianHad === 1 ? 'was a spending-limit test that Agent Vault let through' : 'were spending-limit tests that Agent Vault let through'}. Their records (payment fields and a body`,
    'hash) are in `docs/proof/had/` and their hashes in `docs/proof/rantaian.json`, which `npm run verify` checks on chain.',
    '',
    '## 1. From the Instagram post to the website',
    '',
  ];
  if (sela.length === 0) l.push(TIADA);
  else {
    l.push('| Job | Site | Post time (UTC) | Verified on the site (UTC) | Minutes |', '|---|---|---|---|---|');
    for (const s of sela) l.push(`| ${s.kerja} | ${s.laman} | ${s.masa_pos} | ${s.masa_sah} | ${s.minit} |`);
  }
  l.push(
    '',
    '## 2. Steps a person no longer does by hand',
    '',
    `${langkah.length} steps for each change, counted from the adapter config the agent follows:`,
    '',
    ...langkah.map((s, n) => `${n + 1}. ${s}`),
    '',
    '## 3. Days the website missed an announced change',
    '',
    sela.length === 0
      ? TIADA
      : `With the agent: ${hariTanpaNotis(sela)} day(s) in total across ${sela.length} change(s). Before the agent there is no ledger, so no figure is given for "before".`,
    '',
  );
  return l.join('\n');
}

/** Reads the counts out of a Vitest JSON report; null when the shape is not recognised. */
export function ujianDariVitest(v: unknown): Ujian | null {
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  const n = (k: string) => (typeof r[k] === 'number' ? (r[k] as number) : null);
  const fail = n('numTotalTestSuites');
  const lulus = n('numPassedTests');
  const gagal = n('numFailedTests');
  if (fail === null || lulus === null || gagal === null) return null;
  return { fail: Array.isArray(r.testResults) ? r.testResults.length : fail, lulus, gagal };
}
