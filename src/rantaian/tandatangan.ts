// The ONE way to open the agent key (decision 0014). Every mainnet signature starts here.
// Three guards run before the key file is touched, each its own line so a mutation test can remove it:
//   SELARAS_KERING set (dry run, tests) → refuse before any file is read;
//   mainnet unless the caller sets SELARAS_HIDUP to "1" → refuse;
//   under Vitest, a key path outside the system temp folder → refuse (tests never reach the real key).
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { getAddress, type Hex, type PrivateKeyAccount, type Transport } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { diBawah, kembangRumah, type Rantaian } from '../config.js';
import { angkutBaca, bukaDompet, type Dompet } from './klien.js';

export const ENV_KERING = 'SELARAS_KERING';
export const ENV_HIDUP = 'SELARAS_HIDUP';

export type KodPagar = 'kering' | 'hidup_perlu' | 'ujian_kunci_sebenar' | 'kunci_rosak' | 'kunci_salah_alamat' | 'buy_home_sama' | 'buy_home_dalam_repo';

export class PagarKunciError extends Error {
  override name = 'PagarKunciError';
  constructor(
    readonly kod: KodPagar,
    mesej: string,
  ) {
    super(mesej);
  }
}

/**
 * Refuse unless signing is allowed now. `SELARAS_KERING` is read from the given env AND from process.env, so a caller
 * that injects `{}` is still stopped by the dry-run flag the test runner sets. Independent of the attribution tag check.
 */
export function pagarHidup(env: NodeJS.ProcessEnv, mainnet: boolean): void {
  if (env[ENV_KERING] || process.env[ENV_KERING]) throw new PagarKunciError('kering', `${ENV_KERING} is set: no key is read and nothing is signed`); // PAGAR:kering
  if (mainnet && env[ENV_HIDUP] !== '1') throw new PagarKunciError('hidup_perlu', `signing on mainnet needs ${ENV_HIDUP}=1 from the caller`); // PAGAR:hidup
}

export interface PilihanKunci {
  env?: NodeJS.ProcessEnv;
  /** Key file; defaults to `laluan_kunci` in config/rantaian.json. */
  laluan?: string;
  /** Reads the key file; defaults to readFileSync (tests pass a spy). */
  baca?: (laluan: string) => string;
}

type RantaianKunci = Pick<Rantaian, 'rantai_id' | 'dompet_ejen' | 'laluan_kunci'>;

const KUNCI = /^0x[0-9a-fA-F]{64}$/;
const bacaFail = (laluan: string): string => readFileSync(laluan, 'utf8');

function bukaKunci(r: RantaianKunci, p: PilihanKunci): { kunci: Hex; akaun: PrivateKeyAccount } {
  const env = p.env ?? process.env;
  const laluan = kembangRumah(p.laluan ?? r.laluan_kunci);
  const baca = p.baca ?? bacaFail;
  pagarHidup(env, r.rantai_id === celo.id);
  if (process.env.VITEST && !diBawah(laluan, os.tmpdir())) throw new PagarKunciError('ujian_kunci_sebenar', 'under the test runner a key is only read from the temp folder'); // PAGAR:ujian
  const teks = baca(laluan).trim();
  if (!KUNCI.test(teks)) throw new PagarKunciError('kunci_rosak', `the key file at ${laluan} does not hold a 0x private key`);
  const kunci = teks as Hex;
  const akaun = privateKeyToAccount(kunci);
  if (akaun.address !== getAddress(r.dompet_ejen)) {
    throw new PagarKunciError('kunci_salah_alamat', `the key file gives ${akaun.address}, not dompet_ejen in config/rantaian.json`);
  }
  return { kunci, akaun };
}

/** The agent account, after every guard. */
export function muatAkaunEjen(r: RantaianKunci, p: PilihanKunci = {}): PrivateKeyAccount {
  return bukaKunci(r, p).akaun;
}

/** The tagged signing client for the agent wallet: guards → key → bukaDompet (which checks the guards and the tag again). */
export function bukaPenandatangan(r: Rantaian, p: PilihanKunci & { angkut?: Transport } = {}): Dompet {
  const env = p.env ?? process.env;
  pagarHidup(env, r.rantai_id === celo.id);
  const akaun = muatAkaunEjen(r, p);
  return bukaDompet(r, akaun, p.angkut ?? angkutBaca(r), env);
}

/** The raw key, for one caller only: src/bayar/buy-import.ts, which pipes it to `buy setup --import` on stdin. */
export function kunciEjenUntukImportBuy(r: RantaianKunci, p: PilihanKunci = {}): Hex {
  return bukaKunci(r, p).kunci;
}
