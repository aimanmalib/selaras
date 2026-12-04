// The demo shop's saved settings and its one admin account, kept as small JSON files under state/contoh/.
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import path from 'node:path';
import type { Cuti, Dwibahasa, TetapanContoh } from './web-config.js';
import { cincangKata, cincangToken, sahkanKata, tokenRawak } from './kunci.js';

export interface Akaun {
  emel: string;
  cincang: string;
}

export class RalatBorang extends Error {
  constructor(readonly kunci: string) {
    super(kunci);
  }
}

function tulisAtom(fail: string, data: unknown, mod = 0o600): void {
  mkdirSync(path.dirname(fail), { recursive: true });
  const tmp = `${fail}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: mod });
  renameSync(tmp, fail);
  chmodSync(fail, mod);
}

function tanpaKawalan(t: string): string {
  return [...t].map((c) => { const n = c.charCodeAt(0); return n < 32 || n === 127 ? ' ' : c; }).join('');
}

/** Trim, drop control characters, enforce the field length (PRD 5.2: text fields ≤ 140). */
export function teksMedan(v: unknown, maks: number): string {
  const t = tanpaKawalan(typeof v === 'string' ? v : '').trim();
  if ([...t].length > maks) throw new RalatBorang('contoh.error.too_long');
  return t;
}

const TARIKH = /^(\d{4})-(\d{2})-(\d{2})$/;

export function tarikhSah(v: string): boolean {
  const m = TARIKH.exec(v);
  if (!m) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export interface Suntingan {
  notice: Dwibahasa;
  closures: Cuti[];
}

/** Turns the posted admin form into a checked edit. Rows with no date are dropped; half-filled rows are an error. */
export function bacaBorang(badan: Record<string, unknown>, maks: number, cutiMaks: number): Suntingan {
  const notice = { en: teksMedan(badan.notice_en, maks), ms: teksMedan(badan.notice_ms, maks) };
  const closures: Cuti[] = [];
  for (let i = 0; i < cutiMaks; i++) {
    const tarikh = teksMedan(badan[`closure_${i}_date`], 10);
    const en = teksMedan(badan[`closure_${i}_en`], maks);
    const ms = teksMedan(badan[`closure_${i}_ms`], maks);
    if (tarikh === '' && en === '' && ms === '') continue;
    if (!tarikhSah(tarikh)) throw new RalatBorang('contoh.error.date');
    if (en === '' || ms === '') throw new RalatBorang('contoh.error.reason');
    closures.push({ tarikh, sebab: { en, ms } });
  }
  closures.sort((a, b) => a.tarikh.localeCompare(b.tarikh));
  return { notice, closures };
}

export class StorContoh {
  private readonly sesi = new Map<string, number>();

  constructor(
    private readonly folder: string,
    private readonly awal: TetapanContoh,
    private readonly sesiMs: number,
    private readonly jam: () => number = Date.now,
  ) {}

  private get failTetapan(): string {
    return path.join(this.folder, 'tetapan.json');
  }

  private get failAkaun(): string {
    return path.join(this.folder, 'akaun.json');
  }

  tetapan(): TetapanContoh {
    if (!existsSync(this.failTetapan)) return structuredClone(this.awal);
    return JSON.parse(readFileSync(this.failTetapan, 'utf8')) as TetapanContoh;
  }

  simpan(s: Suntingan): TetapanContoh {
    const baru: TetapanContoh = { ...this.tetapan(), notice: s.notice, closures: s.closures, dikemas: new Date(this.jam()).toISOString() };
    tulisAtom(this.failTetapan, baru, 0o644);
    return baru;
  }

  akaun(): Akaun | null {
    if (!existsSync(this.failAkaun)) return null;
    return JSON.parse(readFileSync(this.failAkaun, 'utf8')) as Akaun;
  }

  /** Install step only: stores the scrypt hash. The plain password is never written here. */
  async tetapkanAkaun(emel: string, kata: string): Promise<void> {
    tulisAtom(this.failAkaun, { emel: emel.trim().toLowerCase(), cincang: await cincangKata(kata) });
  }

  /** Returns a new session token when the email and password match the stored account. */
  async masuk(emel: string, kata: string): Promise<string | null> {
    const a = this.akaun();
    if (!a) return null;
    const emelSama = a.emel === emel.trim().toLowerCase();
    const kataSama = await sahkanKata(kata, a.cincang);
    if (!emelSama || !kataSama) return null;
    const token = tokenRawak();
    this.sesi.set(cincangToken(token), this.jam() + this.sesiMs);
    return token;
  }

  sesiSah(token: string | undefined): boolean {
    if (!token) return false;
    const k = cincangToken(token);
    const tamat = this.sesi.get(k);
    if (tamat === undefined) return false;
    if (tamat <= this.jam()) {
      this.sesi.delete(k);
      return false;
    }
    return true;
  }

  keluar(token: string | undefined): void {
    if (token) this.sesi.delete(cincangToken(token));
  }
}
