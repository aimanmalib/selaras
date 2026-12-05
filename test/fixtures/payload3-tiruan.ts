// Synthetic Payload 3 admin + public REST API behind the vault interface (test only; no real site, no network).
// It copies the Payload behaviour the adapter must survive: one form per locale (?locale=<code>), localisation
// `fallback: true` (a locale without its own value is shown with the default locale's text, and a save stores
// whatever the form holds), `fallback-locale=none` on the API, and the vault's blind rules after a token fill.
import { sebabPemilihDitolak } from '../../src/peti/aturan.js';
import type { LogMasuk, Pelayar, Pemerhatian, PetiBackend } from '../../src/peti/jenis.js';
import { pngPadu } from '../../src/peti/png.js';
import type { PanduLaman } from '../../src/laman/pandu-jenis.js';

export type Dokumen = Record<string, Record<string, string | null>>;

export interface PilihanTiruan {
  pandu: PanduLaman;
  lalai: string;
  awal: Dokumen;
  kelayakan: { emel: string; kata_laluan: string };
  /** The next fill on a non-default locale page is lost (the save then stores the fallback text). One shot. */
  isiHilangSekali?: boolean;
}

const gagal = (kod: string): Error => Object.assign(new Error(kod), { code: kod });

export class PayloadTiruan implements PetiBackend {
  readonly dok: Dokumen;
  readonly panggilan: string[] = [];
  readonly hos = new Set<string>();
  /** Locale of every save, in order. */
  readonly simpanan: string[] = [];
  readonly percubaanLogMasuk: number[] = [];
  isiHilang: boolean;
  private readonly token = new Map<string, string>();

  constructor(readonly o: PilihanTiruan) {
    this.dok = structuredClone(o.awal);
    this.isiHilang = o.isiHilangSekali === true;
    this.token.set('avtok_e_' + 'x'.repeat(20), o.kelayakan.emel);
    this.token.set('avtok_k_' + 'y'.repeat(20), o.kelayakan.kata_laluan);
  }

  async katalog(url: string): Promise<LogMasuk[]> {
    const hos = new URL(this.o.pandu.asas).host;
    if (new URL(url).host !== hos) return [];
    const [e, k] = [...this.token.keys()];
    return [{ id: 'l1', hos, label: 'Selaras (ejen)', token: { emel: e as string, kata_laluan: k as string } }];
  }

  async bukaPelayar(): Promise<Pelayar> {
    return new BorangPayload(this, this.token);
  }

  /** Value a locale form shows on load: its own, or (fallback: true) the default locale's. */
  nilaiBorang(locale: string, slot: string): string {
    return this.dok[locale]?.[slot] ?? this.dok[this.o.lalai]?.[slot] ?? '';
  }

  /** GET /api/globals/<slug>?locale=..&fallback-locale=.. as Payload answers it. */
  api(url: string): Record<string, string | null> {
    const u = new URL(url);
    this.hos.add(u.host);
    const locale = u.searchParams.get('locale') ?? this.o.lalai;
    const tiada = u.searchParams.get('fallback-locale') === 'none';
    const slot = Object.keys(this.o.pandu.medan);
    return Object.fromEntries(slot.map((s) => [s, this.dok[locale]?.[s] ?? (tiada ? null : (this.dok[this.o.lalai]?.[s] ?? null))]));
  }
}

class BorangPayload implements Pelayar {
  private laluan = '';
  private locale = '';
  private masuk = false;
  private tab = false;
  private toast = false;
  private buta = false;
  private readonly borang = new Map<string, string>();
  private readonly log = new Map<string, string>();

  constructor(
    private readonly t: PayloadTiruan,
    private readonly token: Map<string, string>,
  ) {}

  private get p(): PanduLaman {
    return this.t.o.pandu;
  }

  private slotUntuk(pemilih: string): string | undefined {
    return Object.entries(this.p.medan).find(([, b]) => Object.values(b).some((m) => m.pemilih === pemilih))?.[0];
  }

  private halamanGlobal(): boolean {
    return Object.values(this.p.medan).some((b) => Object.values(b).some((m) => m.laluan.split('?')[0] === this.laluan));
  }

  private wujud(s: string): boolean {
    const p = this.p;
    if (this.laluan === p.log_masuk.laluan) return [p.log_masuk.emel, p.log_masuk.kunci, p.log_masuk.hantar].includes(s);
    if (!this.masuk) return false;
    if (s === p.tanda_masuk) return true;
    if (!this.halamanGlobal()) return false;
    if (s === p.tab || s === p.simpan) return true;
    if (s === p.tanda_berjaya) return this.toast;
    return this.tab && this.slotUntuk(s) !== undefined;
  }

  private rekod(apa: string, s: string): void {
    this.t.panggilan.push(`${apa} ${s}`);
    if (this.buta && sebabPemilihDitolak(s) !== null) throw gagal('sensitive_data_blocked');
  }

  async pergi(url: string): Promise<void> {
    const u = new URL(url);
    if (u.protocol !== 'https:') throw gagal('insecure_page');
    this.t.hos.add(u.host);
    this.laluan = this.masuk || u.pathname === this.p.log_masuk.laluan ? u.pathname : this.p.log_masuk.laluan;
    this.locale = u.searchParams.get('locale') ?? this.t.o.lalai;
    this.t.panggilan.push(`pergi ${this.laluan}${this.locale === this.t.o.lalai ? '' : `?locale=${this.locale}`}`);
    this.tab = false;
    this.toast = false;
    this.borang.clear();
    for (const slot of Object.keys(this.p.medan)) this.borang.set(slot, this.t.nilaiBorang(this.locale, slot));
  }

  async klik(s: string): Promise<void> {
    this.rekod('klik', s);
    if (!this.wujud(s)) throw gagal('request_timeout');
    const p = this.p;
    if (s === p.log_masuk.hantar) {
      this.t.percubaanLogMasuk.push(1);
      this.masuk = this.log.get(p.log_masuk.emel) === this.t.o.kelayakan.emel && this.log.get(p.log_masuk.kunci) === this.t.o.kelayakan.kata_laluan;
      if (this.masuk) this.laluan = '/admin';
    } else if (s === p.tab) {
      this.tab = true;
    } else if (s === p.simpan) {
      // Payload saves the whole form for the page's locale, fallback text included.
      for (const [slot, v] of this.borang) (this.t.dok[this.locale] ??= {})[slot] = v;
      this.t.simpanan.push(this.locale);
      this.toast = true;
    }
  }

  async tekan(): Promise<void> {}

  async isi(s: string, teks: string): Promise<void> {
    this.rekod('isi', s);
    if (!this.wujud(s)) throw gagal('request_timeout');
    if (this.t.isiHilang && this.locale !== this.t.o.lalai) {
      this.t.isiHilang = false;
      return;
    }
    this.borang.set(this.slotUntuk(s) as string, teks);
  }

  async isiToken(s: string, token: string): Promise<void> {
    this.t.panggilan.push(`isiToken ${s}`);
    const v = this.token.get(token);
    if (v === undefined) throw gagal('token_not_found');
    if (!this.wujud(s)) throw gagal('request_timeout');
    this.log.set(s, v);
    this.buta = true;
  }

  async kira(s: string): Promise<number> {
    this.rekod('kira', s);
    return this.wujud(s) ? 1 : 0;
  }

  async tunggu(s: string): Promise<void> {
    this.rekod('tunggu', s);
    if (!this.wujud(s)) throw gagal('request_timeout');
  }

  async perhati(): Promise<Pemerhatian> {
    return { nampakLogMasuk: this.laluan === this.p.log_masuk.laluan, sudahMasuk: this.masuk, ralat: false, cabaran: false };
  }

  async tangkap(): Promise<Uint8Array> {
    return this.buta ? pngPadu(8, 8, [0, 0, 0]) : pngPadu(8, 8, [250, 250, 250]);
  }

  async tutup(): Promise<void> {}
}
