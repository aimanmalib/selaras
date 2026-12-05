// `selaras daftar [--kering]` (PRD K30, §0.3): registers the agent in the ERC-8004 registry from the agent wallet.
// Every refusal below happens BEFORE the key is read: no attribution tag, a chain other than Celo mainnet, or an agent
// card whose image or URI does not answer 200. `--kering` estimates gas for the tagged call from the wallet address
// alone and sends nothing. A live run records the id in config/rantaian.json and the hash in docs/proof/rantaian.json.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { getAddress, type Hash } from 'viem';
import { celo } from 'viem/chains';
import { loadKad, loadRantaian, mayTransact, type Kad, type Rantaian } from '../config.js';
import { FAIL_PROOF, type TxBukti } from './sahkan.js';

export const RC_DITOLAK = 3;

export interface DepDaftar {
  root: string;
  /** HTTP status of a GET to the URL; 0 when it cannot be reached. */
  semakUrl(url: string): Promise<number>;
  /** Gas estimate for register(uri) from the agent wallet with the tag appended. Reads no key. */
  anggar(r: Rantaian, kad: Kad): Promise<bigint>;
  /** Opens the key through the guarded signer and registers. Only reached after every check passed. */
  hantar(r: Rantaian, kad: Kad): Promise<{ hash: Hash; id: number }>;
  log(s: string): void;
  ralat(s: string): void;
}

function tulisJson(p: string, v: unknown): void {
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(v, null, 2)}\n`);
  renameSync(tmp, p);
}

/** Records the new id in config/rantaian.json, keeping every other field and its order. */
export function rekodId(root: string, id: number): void {
  const p = path.join(root, 'config', 'rantaian.json');
  const v = JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
  v.id_ejen = id;
  tulisJson(p, v);
}

/** Appends one transaction to docs/proof/rantaian.json (created when missing). */
export function rekodBukti(root: string, t: TxBukti): void {
  const p = path.join(root, FAIL_PROOF);
  mkdirSync(path.dirname(p), { recursive: true });
  const v = existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as { transaksi?: TxBukti[] }) : {};
  tulisJson(p, { ...v, transaksi: [...(v.transaksi ?? []), t] });
}

/** Why a registration may not start now, or null. Never touches the key. */
export async function sebabTolak(r: Rantaian, kad: Kad, semakUrl: DepDaftar['semakUrl']): Promise<string | null> {
  if (!mayTransact(r)) return 'no attribution tag in config/rantaian.json (kod_atribusi); nothing is sent before it is set';
  if (r.rantai_id !== celo.id) return `chain ${r.rantai_id} is not Celo mainnet (${celo.id})`;
  for (const url of [kad.imej, kad.uri_kad]) {
    const s = await semakUrl(url);
    if (s !== 200) return `${url} answered ${s || 'nothing'}, not 200; the registry would point at a broken card`;
  }
  return null;
}

export async function arahanDaftar(args: string[], dep: DepDaftar): Promise<number> {
  const r = loadRantaian(dep.root);
  const kad = loadKad(dep.root);
  if (r.id_ejen !== null) {
    dep.log(JSON.stringify({ sudah: true, id_ejen: r.id_ejen }));
    return 0;
  }
  const tolak = await sebabTolak(r, kad, dep.semakUrl);
  if (tolak) {
    dep.ralat(`daftar refused: ${tolak}`);
    return RC_DITOLAK;
  }
  const asas = { dari: getAddress(r.dompet_ejen), registri: getAddress(r.registri_identiti), uri: kad.uri_kad };
  if (args.includes('--kering')) {
    try {
      const gas = await dep.anggar(r, kad);
      dep.log(JSON.stringify({ kering: true, ...asas, gas: gas.toString(), dihantar: false }));
      return 0;
    } catch (e) {
      dep.ralat(`daftar --kering: estimate failed: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
      return 1;
    }
  }
  const { hash, id } = await dep.hantar(r, kad);
  rekodId(dep.root, id);
  rekodBukti(dep.root, { hash, jenis: 'daftar', dompet: 'ejen' });
  dep.log(JSON.stringify({ ...asas, hash, id_ejen: id }));
  return 0;
}
