// Demo watch for the judging days (PELAN JC6): one POST /cuba on the live site, polled the way a visitor's page polls it,
// then a verdict. A problem is: the driver is not the expected one, any step failed, no answer within had_saat, or the run
// paid for something (the /cuba budget is zero, so a payment also leaves a stop marker and later runs do nothing).
// At most one owner warning a day, kept with a dated marker file like the /healthz check.
// Self-contained (node: imports only) so cron can run it with `node --experimental-strip-types` without a build.
//   node --experimental-strip-types src/cuba/pengawal.ts [--url <site>] [--state <dir>] [--cetak]
import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface PengawalConfig {
  url: string;
  pemandu_dijangka: string;
  had_saat: number;
  tinjau_ms_lalai: number;
  notify: string;
  tahap: string;
}

export interface LangkahAwam {
  id: string;
  keadaan: string;
}

export interface KerjaAwam {
  id: string;
  status: string;
  pemandu: string;
  langkah: LangkahAwam[];
}

export interface DepsSemak {
  cfg: PengawalConfig;
  fetch: typeof fetch;
  jam: () => number;
  tidur: (ms: number) => Promise<void>;
}

export interface HasilSemak {
  ok: boolean;
  bayar: boolean;
  masalah: string[];
  id: string | null;
  saat: number;
}

async function kiraBayar(d: DepsSemak): Promise<number | null> {
  try {
    const r = await d.fetch(`${d.cfg.url}/lejar.json`, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { baris?: { jenis?: string }[] };
    return Array.isArray(j.baris) ? j.baris.filter((b) => b.jenis === 'bayar').length : null;
  } catch {
    return null;
  }
}

/** The verdict on one finished (or unfinished) job; pure, so the rules are tested without a network. */
export function nilai(cfg: PengawalConfig, kerja: KerjaAwam | null, bayarSebelum: number | null, bayarSelepas: number | null): { masalah: string[]; bayar: boolean } {
  const masalah: string[] = [];
  if (kerja === null) return { masalah: [`no answer within ${cfg.had_saat} s`], bayar: false };
  if (kerja.status === 'jalan') masalah.push(`no answer within ${cfg.had_saat} s`);
  if (kerja.pemandu !== cfg.pemandu_dijangka) masalah.push(`driver is ${kerja.pemandu}, not ${cfg.pemandu_dijangka}`);
  for (const l of kerja.langkah) if (l.keadaan === 'gagal') masalah.push(`step ${l.id} failed`);
  if (kerja.status === 'gagal' && !kerja.langkah.some((l) => l.keadaan === 'gagal')) masalah.push('run failed');
  const bayar = kerja.langkah.some((l) => l.id === 'pay' && l.keadaan === 'ok') || (bayarSebelum !== null && bayarSelepas !== null && bayarSelepas > bayarSebelum);
  if (bayar) masalah.push('the run made a payment (the /cuba budget must stay zero)');
  return { masalah, bayar };
}

/** One live run: POST /cuba, poll its job until it ends or had_saat passes, then the verdict. */
export async function semakSekali(d: DepsSemak): Promise<HasilSemak> {
  const mula = d.jam();
  const saat = () => Math.round((d.jam() - mula) / 100) / 10;
  const sebelum = await kiraBayar(d);
  let masuk: { id?: string; tinjau?: string; tinjau_ms?: number };
  try {
    const r = await d.fetch(`${d.cfg.url}/cuba`, { method: 'POST', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    masuk = (await r.json().catch(() => ({}))) as typeof masuk;
    if (r.status !== 202 || typeof masuk.tinjau !== 'string') return { ok: false, bayar: false, masalah: [`POST /cuba answered HTTP ${r.status}`], id: null, saat: saat() };
  } catch (e) {
    return { ok: false, bayar: false, masalah: [`POST /cuba did not answer (${(e as Error).name})`], id: null, saat: saat() };
  }
  const selang = typeof masuk.tinjau_ms === 'number' && masuk.tinjau_ms > 0 ? masuk.tinjau_ms : d.cfg.tinjau_ms_lalai;
  let kerja: KerjaAwam | null = null;
  while (d.jam() - mula < d.cfg.had_saat * 1000) {
    await d.tidur(selang);
    try {
      const j = await d.fetch(`${d.cfg.url}${masuk.tinjau}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
      if (j.ok) kerja = (await j.json()) as KerjaAwam;
    } catch {
      // a lost poll is retried until had_saat; only the deadline turns it into a problem
    }
    if (kerja !== null && kerja.status !== 'jalan') break;
  }
  const selepas = await kiraBayar(d);
  const { masalah, bayar } = nilai(d.cfg, kerja, sebelum, selepas);
  return { ok: masalah.length === 0, bayar, masalah, id: masuk.id ?? null, saat: saat() };
}

export interface DepsJalan extends DepsSemak {
  folderState: string;
  /** Sends the owner warning; true when it went out. */
  maklum: (mesej: string) => Promise<boolean>;
}

/** One cron tick: honour the stop marker, run the check, log it, and warn at most once per UTC day. Returns the exit code. */
export async function jalan(d: DepsJalan): Promise<number> {
  mkdirSync(d.folderState, { recursive: true });
  const log = path.join(d.folderState, 'pengawal-cuba.log');
  const henti = path.join(d.folderState, 'pengawal-cuba.henti');
  const kini = () => new Date(d.jam()).toISOString();
  if (existsSync(henti)) {
    appendFileSync(log, `${kini()} stopped: ${henti} exists (a run paid); remove it after checking the ledger\n`);
    return 2;
  }
  const h = await semakSekali(d);
  appendFileSync(log, `${kini()} ${h.ok ? 'ok' : 'PROBLEM'} id=${h.id ?? '-'} ${h.saat} s${h.masalah.length ? ` — ${h.masalah.join('; ')}` : ''}\n`);
  if (h.bayar) writeFileSync(henti, `${kini()} ${h.masalah.join('; ')}\n`);
  if (h.ok) return 0;
  const tanda = path.join(d.folderState, `pengawal-cuba-${kini().slice(0, 10)}.sent`);
  if (existsSync(tanda)) return 1;
  const mesej =
    `Selaras: larian /cuba di ${d.cfg.url} bermasalah — ${h.masalah.join('; ')}. ` +
    `Kenapa: juri mungkin menekan butang yang sama. ` +
    `Dibuat: dicatat dalam state/log/pengawal-cuba.log${h.bayar ? '; pengawal berhenti (fail pengawal-cuba.henti) kerana larian membuat bayaran' : ''}; amaran seterusnya esok.`;
  if (await d.maklum(mesej)) writeFileSync(tanda, `${kini()}\n`);
  return 1;
}

function arg(nama: string): string | undefined {
  const i = process.argv.indexOf(`--${nama}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function utama(): Promise<void> {
  const cfg = JSON.parse(readFileSync('config/pengawal.json', 'utf8')) as PengawalConfig;
  const url = arg('url');
  if (url !== undefined) cfg.url = url.replace(/\/$/, '');
  const cetak = process.argv.includes('--cetak');
  const notify = cfg.notify.replace(/^~(?=\/)/, homedir());
  const rc = await jalan({
    cfg,
    fetch,
    jam: () => Date.now(),
    tidur: (ms) => new Promise((s) => setTimeout(s, ms)),
    folderState: arg('state') ?? path.join('state', 'log'),
    maklum: async (mesej) => {
      if (cetak) {
        console.log(`WARN ${mesej}`);
        return true;
      }
      return new Promise<boolean>((s) => execFile(notify, [mesej, cfg.tahap], { timeout: 60_000 }, (e) => s(e === null)));
    },
  });
  process.exitCode = rc;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) void utama();
