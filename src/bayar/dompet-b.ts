// Wallet B: the agent's own EOA, paying through the official `@celo/buy` CLI (PRD K9) with the key imported into
// BUY_HOME on the host. Selaras never holds the key: it runs `buy curl` and reads stdout (route answer + status)
// and stderr (`{"error":{code,message}}`, measured 3 Dec 2026). The CLI's daily cap (`buy account cap`) sits
// under the code's own budget guard.
import type { Bajet, Token } from '../config.js';
import type { HasilBayar } from './hasil.js';

export interface HasilProses {
  kod: number;
  stdout: string;
  stderr: string;
}

/** Runs the `buy` binary with these arguments; injected so tests never pay. */
export type Jalan = (args: readonly string[]) => Promise<HasilProses>;

export interface PermintaanB {
  url: string;
  kaedah: 'GET' | 'POST';
  badan?: string;
  maks: number;
  sandbox: boolean;
  /** ERC-8004 id once registered (K32); sent as X-8004-Agent-Id. */
  idEjen?: string | null;
}

const PENANDA = '\n__selaras_http__';

export function argsB(b: Bajet['dompet_b'], p: PermintaanB): string[] {
  if (!p.url.startsWith('https://gateway.usebuy.ai/')) throw new Error('wallet B pays buy gateway routes only');
  if (!(p.maks > 0 && p.maks < 1)) throw new Error('maxAmount must be above 0 and below 1');
  const token: Token = p.sandbox ? b.token_sandbox : b.token;
  const args = [
    ...(p.sandbox ? ['--sandbox'] : []),
    '--json',
    '--account',
    p.sandbox ? b.akaun_sandbox : b.akaun,
    'curl',
    '--max-amount',
    String(p.maks),
    '--token',
    token,
    '-sS',
    '-w',
    `${PENANDA}%{http_code}`,
    '-X',
    p.kaedah,
  ];
  if (p.idEjen) {
    if (!/^\d+$/.test(p.idEjen)) throw new Error('agent id must be digits');
    args.push('-H', `X-8004-Agent-Id: ${p.idEjen}`);
  }
  if (p.badan !== undefined) args.push('-H', 'content-type: application/json', '--data-raw', p.badan);
  args.push(p.url);
  return args;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function parse(teks: string): unknown {
  try {
    return JSON.parse(teks) as unknown;
  } catch {
    return null;
  }
}

/** Codes the CLI raises before it signs anything (nothing reached the seller). */
const SEBELUM_TANDATANGAN = ['amount_exceeds_max', 'daily_cap_exceeded', 'insufficient_balance', 'no_account', 'invalid_argument'];

export function bacaHasilB(h: HasilProses): HasilBayar {
  const i = h.stdout.lastIndexOf(PENANDA);
  const status = i >= 0 ? Number(h.stdout.slice(i + PENANDA.length).trim()) : 0;
  const badan = i >= 0 ? h.stdout.slice(0, i) : h.stdout;
  if (h.kod === 0 && status >= 200 && status < 300) {
    const v = parse(badan);
    const bayaran = isObj(v) && isObj(v.payment) ? v.payment : {};
    return {
      jenis: 'bayar',
      dompet: 'B',
      hash: isObj(v) && typeof v.transaction === 'string' ? v.transaction : null,
      jumlah: typeof bayaran.usd === 'string' ? bayaran.usd : null,
      token: typeof bayaran.token === 'string' ? bayaran.token : null,
      rangkaian: null,
      statusHttp: status,
      jawapan: v,
    };
  }
  const e = parse(h.stderr.trim().split('\n').pop() ?? '');
  const err = isObj(e) && isObj(e.error) ? e.error : {};
  const kodCli = typeof err.code === 'string' ? err.code : null;
  // A failed upstream call answers with a JSON body such as {"error":"provider_error","paymentSettled":false}.
  const b = parse(badan);
  const kodGerbang = isObj(b) && typeof b.error === 'string' && b.error !== '' ? b.error : null;
  const tidakSelesai = isObj(b) && b.paymentSettled === false;
  const kod = kodCli ?? kodGerbang ?? (status > 0 ? `http_${status}` : `keluar_${h.kod}`);
  return {
    jenis: 'ralat',
    dompet: 'B',
    kod,
    mesej: typeof err.message === 'string' ? err.message : '',
    statusHttp: status,
    dihantar: !(kodCli && SEBELUM_TANDATANGAN.includes(kodCli)),
    selesai: tidakSelesai ? false : null,
    // buy docs: a paid call that ends without 2xx is not retried blindly; the receipt is checked first.
    kunciSamaSahaja: !(kodCli && SEBELUM_TANDATANGAN.includes(kodCli)),
  };
}

export async function bayarB(jalan: Jalan, b: Bajet['dompet_b'], p: PermintaanB): Promise<HasilBayar> {
  return bacaHasilB(await jalan(argsB(b, p)));
}

/** `buy account cap <name> <amount>`: the CLI's own daily ceiling, set from config. */
export function argsHadHarian(b: Bajet['dompet_b'], sandbox: boolean): string[] {
  return [...(sandbox ? ['--sandbox'] : []), '--json', 'account', 'cap', sandbox ? b.akaun_sandbox : b.akaun, String(b.had_harian)];
}
