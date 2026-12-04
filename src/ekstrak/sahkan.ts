// The code check on what the model extracted (PRD K8): the quote must be part of the caption, the date must be a real
// calendar day, not in the past and at most N days ahead (shop time), and the reason short and free of links or
// handles. Notice text is built from templates in locales/*.json, never taken from the model whole.
import { t, type Lang, type Messages } from '../i18n.js';

export const JENIS_CALON = ['tutup', 'waktu-khas'] as const;
export type JenisCalon = (typeof JENIS_CALON)[number];

export interface Calon {
  jenis: JenisCalon;
  /** YYYY-MM-DD in the shop's time zone. */
  tarikh: string;
  sebab_ms: string;
  sebab_en: string;
  petikan: string;
}

export interface HadSahkan {
  hariDepanMaks: number;
  sebabMaks: number;
  zonWaktu: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const LARANG_SEBAB = /(https?:\/\/|www\.|[@#<>{}]|\b[a-z0-9-]+\.(com|my|net|org|io)\b)/i;

const ringkas = (s: string): string => s.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();

/** Calendar day of `kini` in the given time zone, as YYYY-MM-DD. */
export function hariIni(kini: Date, zonWaktu: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zonWaktu, year: 'numeric', month: '2-digit', day: '2-digit' }).format(kini);
}

function hariUtc(iso: string): number | null {
  const m = ISO.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const semula = new Date(ms);
  if (semula.getUTCFullYear() !== y || semula.getUTCMonth() !== mo - 1 || semula.getUTCDate() !== d) return null;
  return ms / 86_400_000;
}

/** Problems with one candidate; empty when it may become a proposal. */
export function masalahCalon(c: Calon, kapsyen: string, kini: Date, had: HadSahkan): string[] {
  const out: string[] = [];
  if (!JENIS_CALON.includes(c.jenis)) out.push('unknown kind');
  const p = ringkas(c.petikan);
  if (p.length < 4 || !ringkas(kapsyen).includes(p)) out.push('quote is not part of the caption');
  const hari = hariUtc(c.tarikh);
  const mula = hariUtc(hariIni(kini, had.zonWaktu));
  if (hari === null || mula === null) out.push('date is not a real day');
  else if (hari < mula) out.push('date is in the past');
  else if (hari - mula > had.hariDepanMaks) out.push(`date is more than ${had.hariDepanMaks} days ahead`);
  for (const [k, s] of [['sebab_ms', c.sebab_ms], ['sebab_en', c.sebab_en]] as const) {
    const v = s.trim();
    if (v === '' || [...v].length > had.sebabMaks) out.push(`${k} must be 1 to ${had.sebabMaks} characters`);
    else if (LARANG_SEBAB.test(v)) out.push(`${k} may not hold links, handles or markup`);
  }
  return out;
}

export function tarikhPanjang(iso: string, lang: Lang): string {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(lang === 'ms' ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(ms);
}

/** Notice text in one language, from the locale template for the candidate's kind. */
export function teksNotis(c: Calon, lang: Lang, mesej: Messages): string {
  const kunci = c.jenis === 'tutup' ? 'notice.closed' : 'notice.hours';
  return t(mesej, kunci, { date: tarikhPanjang(c.tarikh, lang), reason: (lang === 'ms' ? c.sebab_ms : c.sebab_en).trim() });
}
