// CLI commands for the first payment and the spending-rule measurement (decision 0018). Both are dry by default:
// `--kering` (and any run without SELARAS_HIDUP=1) reads only free things — the gateway catalogue, the 402 quotes and
// the chain balances — and prints the plan. No transaction, no signature, no ledger line.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PERANAN_UJIAN, REPO_ROOT, homeBuy, loadBajet, loadRantaian, loadSumber, mayTransact, type PerananUjian } from '../config.js';
import { klienBaca } from '../rantaian/klien.js';
import { bukaPenandatangan, pagarHidup } from '../rantaian/tandatangan.js';
import { laksanaTukar, loadTukar, rancangTukar, type DompetTukar, type PembacaPetik } from '../rantaian/tukar.js';
import { formatUnits } from 'viem';
import { baca, baris, rahsiaEnv, tambah } from '../lejar/lejar.js';
import { sebutHarga } from './bayar.js';
import { semakDana, type PembacaBaki } from './dana.js';
import { ambilSebenar, avDariEnv, jalanBuy } from './hos.js';
import { kunciBaca } from './kunci.js';
import { bayarBersandaran, inputUntuk, katalogDari, urutanSandaran } from './sandaran.js';
import { barisLejarHad, patutDiukur, rancang, sumberUjianHad, ukurHad, type RekodHad } from './ukur-had.js';

const nilai = (args: readonly string[], f: string): string | undefined => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);

/** Route inputs for a real shop live in its untracked site config; the file maps source id → input. */
function bacaInput(fail: string | undefined): Record<string, unknown> {
  if (!fail) return {};
  const v = JSON.parse(readFileSync(fail, 'utf8')) as unknown;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('--input must be a JSON object of source id → input');
  return v as Record<string, unknown>;
}

/** Reads the live gateway catalogue once; an unreachable catalogue skips nothing. */
export async function katalogHidup(url: string): Promise<(id: string) => Promise<boolean | null>> {
  try {
    const j = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    return katalogDari(j.ok ? await j.text() : '');
  } catch {
    return katalogDari('');
  }
}

/** `bayar-pertama [--kering] [--laman <id>] [--input <file>]`. */
export async function arahanBayarPertama(args: readonly string[], env: NodeJS.ProcessEnv = process.env, root = REPO_ROOT): Promise<number> {
  const kering = args.includes('--kering') || env.SELARAS_HIDUP !== '1';
  const laman = nilai(args, '--laman') ?? 'contoh';
  const input = bacaInput(nilai(args, '--input'));
  const [bajet, sumber, rantaian] = [loadBajet(root), loadSumber(root), loadRantaian(root)];
  const katalog = await katalogHidup(sumber.bayaran_pertama?.katalog ?? '');
  const dana = await semakDana(rantaian, sumber, klienBaca(rantaian) as unknown as PembacaBaki);
  console.log(JSON.stringify({ dana }));
  if (kering) {
    for (const s of urutanSandaran(sumber)) {
      const i = inputUntuk(s, input);
      const url = `${sumber.gerbang_buy}${s.laluan}`;
      const harga = i === null ? null : await sebutHarga(ambilSebenar, url, JSON.stringify(i), 'celo', bajet.dompet_b.token).then((x) => x.harga, (e: unknown) => (e instanceof Error ? e.message : String(e)));
      console.log(JSON.stringify({ sumber: s.id, tersedia: await katalog(s.id), harga_maks: s.harga_maks, sebut: harga, input: i === null ? 'none' : 'set' }));
    }
    console.log(JSON.stringify({ kering: true, atribusi: mayTransact(rantaian), nota: 'dry run: no payment, no ledger line' }));
    return dana.cukup ? 0 : 4;
  }
  pagarHidup(env, true);
  const folder = path.join(root, bajet.lejar.folder);
  const rahsia = rahsiaEnv(env, ['SELF_AGENT_PAY_API_KEY', 'SELARAS_EJEN_KEY', 'ANTHROPIC_API_KEY']);
  const kini = new Date();
  const h = await bayarBersandaran(
    { bajet, sumber, rantaian },
    { ambil: ambilSebenar, jalan: jalanBuy(env, homeBuy(bajet.dompet_b, root)), av: avDariEnv(env), tulis: (b) => tambah(folder, b, rahsia), kini: () => kini },
    { larian: `pertama-${kini.toISOString()}`, laman, jenisLaman: laman === 'contoh' ? 'contoh' : 'sebenar', input, larianHari: 1, sandbox: false, lejar: baca(folder) },
    katalog,
    dana,
  );
  if (h.tiadaDana) {
    console.error(h.tiadaDana);
    return 4;
  }
  console.log(JSON.stringify({ cubaan: h.cubaan, akhir: h.akhir?.baris.jenis ?? null, hash: h.akhir?.baris.hash ?? null }));
  return h.akhir?.baris.jenis === 'bayar' ? 0 : 1;
}

/** Writes the ledger line for one measurement unless a line with the same hash or proof file is already there. */
export function catatLejarHad(r: RekodHad, rekod: string, folder: string, rahsia: readonly string[] = []): boolean {
  const b = barisLejarHad(r, rekod);
  if (!b) return false;
  if (baca(folder).some((x) => x.rekod === rekod || (typeof b.medan.hash === 'string' && x.hash === b.medan.hash))) return false;
  tambah(folder, baris(b.jenis, `ukur-${r.masa}`, 'contoh', b.medan, new Date(r.masa)), rahsia);
  return true;
}

/** `ukur-had --lejar <docs/proof/had/file.json>`: records the ledger line for a measurement taken before the line existed. */
export function arahanLejarHad(fail: string, root = REPO_ROOT): number {
  const r = JSON.parse(readFileSync(path.resolve(root, fail), 'utf8')) as RekodHad;
  const ditulis = catatLejarHad(r, path.relative(root, path.resolve(root, fail)), path.join(root, loadBajet(root).lejar.folder));
  console.log(JSON.stringify({ fail, ditulis }));
  return 0;
}

/** `ukur-had [--kering] [--peranan <role>] [--input <file>]`: one wallet-A call that an Agent Vault rule should stop; the answer (payment fields only when paid) goes to docs/proof/had/. */
export async function arahanUkurHad(args: readonly string[], env: NodeJS.ProcessEnv = process.env, root = REPO_ROOT): Promise<number> {
  const lejar = nilai(args, '--lejar');
  if (lejar) return arahanLejarHad(lejar, root);
  const kering = args.includes('--kering') || env.SELARAS_HIDUP !== '1';
  const [bajet, sumber, rantaian] = [loadBajet(root), loadSumber(root), loadRantaian(root)];
  const peranan = (nilai(args, '--peranan') ?? 'ujian-had') as PerananUjian;
  if (!PERANAN_UJIAN.includes(peranan)) throw new Error(`--peranan must be one of ${PERANAN_UJIAN.join(', ')}`);
  const s = sumberUjianHad(sumber, peranan);
  const badan = JSON.stringify(inputUntuk(s, bacaInput(nilai(args, '--input'))) ?? {});
  const sebut = await sebutHarga(ambilSebenar, `${sumber.gerbang_buy}${s.laluan}`, badan, 'celo', bajet.dompet_b.token);
  const p = rancang(bajet, sumber, sebut.harga, peranan);
  console.log(JSON.stringify({ rancangan: p }));
  if (!patutDiukur(p)) {
    console.error('the quoted price does not fit the rule under test; nothing to measure');
    return 3;
  }
  if (kering) {
    console.log(JSON.stringify({ kering: true, nota: 'dry run: no call to Agent Vault, nothing recorded' }));
    return 0;
  }
  pagarHidup(env, true);
  if (!mayTransact(rantaian)) throw new Error('attribution tag not set: mainnet payments are refused');
  const av = avDariEnv(env);
  if (!av) throw new Error('wallet A is not set up (SELF_AGENT_PAY_API_KEY and SELARAS_AV_WALLET)');
  const kini = new Date();
  const r = await ukurHad(bajet, p, av, ambilSebenar, { badan, kunci: kunciBaca('ukur', s.id, kini, 1), kini });
  const folder = path.join(root, 'docs/proof/had');
  mkdirSync(folder, { recursive: true });
  const fail = path.join(folder, `${kini.toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(fail, `${JSON.stringify(r, null, 2)}\n`);
  // Agent Vault's own refusal is the line the proof page counts (T3); a payment it let through is a payment line.
  catatLejarHad(r, path.relative(root, fail), path.join(root, bajet.lejar.folder), rahsiaEnv(env, ['SELF_AGENT_PAY_API_KEY']));
  console.log(JSON.stringify({ fail: path.relative(root, fail), bukti: r.bukti, kod: r.kod }));
  return r.bukti ? 0 : 1;
}

/** `tukar [--kering]`: CELO from the event faucet → USD₮ on the agent EOA. Dry run asks the quoter only. */
export async function arahanTukar(args: readonly string[], env: NodeJS.ProcessEnv = process.env, root = REPO_ROOT): Promise<number> {
  const kering = args.includes('--kering') || env.SELARAS_HIDUP !== '1';
  const [t, rantaian] = [loadTukar(root), loadRantaian(root)];
  const klien = klienBaca(rantaian);
  const p = await rancangTukar(t, rantaian, klien as unknown as PembacaPetik);
  const celo = await klien.getBalance({ address: rantaian.dompet_ejen as `0x${string}` });
  const ringkas = { masuk_celo: t.jumlah_masuk, yuran: p.yuran, keluar_usdt: formatUnits(p.keluar, rantaian.usdt_perpuluhan), keluar_min_usdt: formatUnits(p.keluarMin, rantaian.usdt_perpuluhan), petikan: p.petikan, baki_celo: formatUnits(celo, 18), atribusi: mayTransact(rantaian) };
  console.log(JSON.stringify(ringkas));
  if (kering) {
    console.log(JSON.stringify({ kering: true, nota: 'dry run: quotes only, nothing signed or sent' }));
    return 0;
  }
  pagarHidup(env, true);
  if (celo < p.masuk) {
    console.error('funds: the agent EOA holds less CELO than jumlah_masuk; waiting for the faucet task (k-5c530cf2)');
    return 4;
  }
  const dompet = bukaPenandatangan(rantaian);
  const h = await laksanaTukar(t, rantaian, p, dompet as unknown as DompetTukar, async (hash) => {
    await klien.waitForTransactionReceipt({ hash });
  });
  console.log(JSON.stringify(h));
  return 0;
}
