// A fake vault and sample site for tests and the keyless demo. It copies the blocks Agent Vault applies
// (blind after a token fill, black captures, no digit or value selectors, HTTPS only, two sessions at a time)
// so the driver and site adapters can be tested without keys. Secrets here are synthetic.
import { sebabPemilihDitolak } from './aturan.js';
import type { LogMasuk, Pelayar, Pemerhatian, PetiBackend } from './jenis.js';
import { pngPadu } from './png.js';
import type { PanduLaman } from '../laman/pandu-jenis.js';

export interface PilihanPalsu {
  pandu: PanduLaman;
  /** Synthetic credentials the fake site accepts. Tokens map to these inside the fake only. */
  kelayakan: { emel: string; kata_laluan: string };
  /** Leave out the e-mail token to copy a login saved without an Email field (red-team note KR4 a). */
  tanpaTokenEmel?: boolean;
  tokenSalah?: boolean;
  cabaran?: boolean;
  sesiMaks?: number;
}

function ralat(code: string): Error {
  return Object.assign(new Error(code), { code });
}

export class PetiPalsu implements PetiBackend {
  readonly tetapan: Record<string, Record<string, string>> = {};
  readonly panggilan: string[] = [];
  readonly percubaanLogMasuk: number[] = [];
  sesiTerbuka = 0;
  private readonly rahsia = new Map<string, string>();
  private readonly login: LogMasuk;

  constructor(readonly pilihan: PilihanPalsu) {
    const hos = new URL(pilihan.pandu.asas).host;
    const emel = 'avtok_emel_' + 'e'.repeat(24);
    const kata = 'avtok_pass_' + 'p'.repeat(24);
    this.rahsia.set(emel, pilihan.kelayakan.emel);
    this.rahsia.set(kata, pilihan.tokenSalah === true ? 'salah' : pilihan.kelayakan.kata_laluan);
    this.login = { id: 'login-1', hos, label: 'Selaras (agent)', token: pilihan.tanpaTokenEmel === true ? { kata_laluan: kata } : { emel, kata_laluan: kata } };
  }

  async katalog(url: string): Promise<LogMasuk[]> {
    return new URL(url).host === this.login.hos ? [structuredClone(this.login)] : [];
  }

  async bukaPelayar(): Promise<Pelayar> {
    if (this.sesiTerbuka >= (this.pilihan.sesiMaks ?? 2)) throw ralat('session_limit');
    this.sesiTerbuka += 1;
    return new PelayarPalsu(this, this.rahsia);
  }

  /** What the site's public settings API would return (PRD K6 checks read this, never the session). */
  tetapanAwam(): Record<string, Record<string, string>> {
    return structuredClone(this.tetapan);
  }
}

class PelayarPalsu implements Pelayar {
  private laluan = '';
  private masuk = false;
  private ralatLogMasuk = false;
  private tabBuka = false;
  private berjaya = false;
  private buta = false;
  private ditutup = false;
  private readonly medan = new Map<string, string>();

  constructor(
    private readonly peti: PetiPalsu,
    private readonly rahsia: Map<string, string>,
  ) {}

  private get p(): PanduLaman {
    return this.peti.pilihan.pandu;
  }

  private catat(apa: string, pemilih = ''): void {
    // Method and selector only: the fake never logs a value either. Logged before the fake's own blocks,
    // so a test can see whether a call reached the "proxy" at all.
    this.peti.panggilan.push(pemilih === '' ? apa : `${apa} ${pemilih}`);
  }

  private semakButa(pemilih: string): void {
    if (this.buta && sebabPemilihDitolak(pemilih) !== null) throw ralat('sensitive_data_blocked');
  }

  private ada(pemilih: string): boolean {
    const p = this.p;
    if (this.peti.pilihan.cabaran === true) return false;
    if (this.laluan === p.log_masuk.laluan) return [p.log_masuk.emel, p.log_masuk.kunci, p.log_masuk.hantar].includes(pemilih);
    if (!this.masuk) return false;
    if (pemilih === p.tanda_masuk) return true;
    const halamanTetapan = Object.values(p.medan).some((b) => Object.values(b).some((m) => m.laluan === this.laluan));
    if (!halamanTetapan) return false;
    if (pemilih === p.tab || pemilih === p.simpan) return true;
    if (pemilih === p.tanda_berjaya) return this.berjaya;
    const dalamTab = p.tab === null || this.tabBuka;
    return dalamTab && Object.values(p.medan).some((b) => Object.values(b).some((m) => m.laluan === this.laluan && m.pemilih === pemilih));
  }

  async pergi(url: string): Promise<void> {
    if (this.ditutup) throw ralat('hard_timeout');
    const u = new URL(url);
    if (u.protocol !== 'https:') throw ralat('insecure_page');
    if (this.peti.pilihan.cabaran === true) throw ralat('challenge_required');
    const asas = new URL(this.p.asas);
    let laluan = u.pathname.startsWith(asas.pathname) ? u.pathname.slice(asas.pathname.replace(/\/$/, '').length) || '/' : u.pathname;
    if (laluan !== this.p.log_masuk.laluan && !this.masuk) laluan = this.p.log_masuk.laluan;
    this.catat('pergi', laluan);
    this.laluan = laluan;
    this.tabBuka = false;
    this.berjaya = false;
  }

  async klik(pemilih: string): Promise<void> {
    this.catat('klik', pemilih);
    this.semakButa(pemilih);
    if (!this.ada(pemilih)) throw ralat('request_timeout');
    const p = this.p;
    if (pemilih === p.log_masuk.hantar) {
      this.peti.percubaanLogMasuk.push(Date.now());
      const ok = this.medan.get(p.log_masuk.emel) === this.peti.pilihan.kelayakan.emel && this.medan.get(p.log_masuk.kunci) === this.peti.pilihan.kelayakan.kata_laluan;
      this.masuk = ok;
      this.ralatLogMasuk = !ok;
      if (ok) this.laluan = '/admin-utama';
    } else if (pemilih === p.tab) {
      this.tabBuka = true;
    } else if (pemilih === p.simpan) {
      for (const [slot, bahasa] of Object.entries(p.medan)) {
        for (const [kod, m] of Object.entries(bahasa)) {
          const v = this.medan.get(m.pemilih);
          if (m.laluan === this.laluan && v !== undefined) (this.peti.tetapan[slot] ??= {})[kod] = v;
        }
      }
      this.berjaya = true;
    }
  }

  async tekan(kekunci: string): Promise<void> {
    this.catat('tekan', kekunci);
  }

  async isi(pemilih: string, teks: string): Promise<void> {
    this.catat('isi', pemilih);
    this.semakButa(pemilih);
    if (!this.ada(pemilih)) throw ralat('request_timeout');
    this.medan.set(pemilih, teks);
  }

  async isiToken(pemilih: string, token: string): Promise<void> {
    this.catat('isiToken', pemilih);
    const nilai = this.rahsia.get(token);
    if (nilai === undefined) throw ralat('token_not_found');
    if (!this.ada(pemilih)) throw ralat('request_timeout');
    this.medan.set(pemilih, nilai);
    this.buta = true;
  }

  async kira(pemilih: string): Promise<number> {
    this.catat('kira', pemilih);
    this.semakButa(pemilih);
    return this.ada(pemilih) ? 1 : 0;
  }

  async tunggu(pemilih: string): Promise<void> {
    this.catat('tunggu', pemilih);
    this.semakButa(pemilih);
    if (!this.ada(pemilih)) throw ralat('request_timeout');
  }

  async perhati(): Promise<Pemerhatian> {
    return { nampakLogMasuk: this.laluan === this.p.log_masuk.laluan, sudahMasuk: this.masuk, ralat: this.ralatLogMasuk, cabaran: this.peti.pilihan.cabaran === true };
  }

  async tangkap(): Promise<Uint8Array> {
    return this.buta ? pngPadu(16, 10, [0, 0, 0]) : pngPadu(16, 10, [240, 236, 228]);
  }

  async tutup(): Promise<void> {
    if (!this.ditutup) {
      this.ditutup = true;
      this.peti.sesiTerbuka -= 1;
    }
  }
}
