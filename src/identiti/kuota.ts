// Daily answers per human, keyed by a hash of the Self nullifier (the raw value is never stored). All agents of
// one person share the count. Writes go to a temp file and are renamed into place, so a crash never leaves a torn file.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type Rekod = Record<string, Record<string, number>>;

export const cincangNullifier = (n: bigint): string => createHash('sha256').update(`self-nullifier:${n.toString()}`).digest('hex');

export class StorKuota {
  constructor(
    private readonly fail: string,
    private readonly had: number,
  ) {}

  private baca(): Rekod {
    if (!existsSync(this.fail)) return {};
    try {
      return JSON.parse(readFileSync(this.fail, 'utf8')) as Rekod;
    } catch {
      return {};
    }
  }

  /** Takes one answer from today's allowance; false (and nothing written) when it is used up. Days other than today are dropped. */
  ambil(cincang: string, hari: string): boolean {
    const semua = this.baca();
    const hariIni = semua[hari] ?? {};
    const guna = hariIni[cincang] ?? 0;
    if (guna >= this.had) return false;
    hariIni[cincang] = guna + 1;
    mkdirSync(path.dirname(this.fail), { recursive: true });
    const sementara = `${this.fail}.${process.pid}.tmp`;
    writeFileSync(sementara, JSON.stringify({ [hari]: hariIni }), { mode: 0o600 });
    renameSync(sementara, this.fail);
    return true;
  }
}
