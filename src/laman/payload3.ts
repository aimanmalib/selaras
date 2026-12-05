// Payload 3 global adapter (PRD §5.4, K13–K15, red-team R14). Payload edits a global one locale at a time: the
// default locale on the plain page, every other locale on the same page with ?locale=<code>. With localisation
// `fallback: true`, a locale with no value of its own is shown (and saved) with the default locale's text, so a
// partial save quietly copies BM into EN. The rules below make that impossible to configure: each language is
// its own page and its own full save, default language first, and each other language is checked through the
// public API with `fallback-locale=none`, so a copied value can never pass as a written one.
// The site itself (URL, selectors) lives in config/laman/<id>.json; nothing here names a site.
import type { PanduLaman } from './pandu-jenis.js';

export const JENIS_PAYLOAD3 = 'payload3-global';

function localeDalam(laluan: string): string | null {
  const q = laluan.indexOf('?');
  return q < 0 ? null : new URLSearchParams(laluan.slice(q + 1)).get('locale');
}

function fallbackTiada(laluan: string): boolean {
  const q = laluan.indexOf('?');
  return q >= 0 && new URLSearchParams(laluan.slice(q + 1)).get('fallback-locale') === 'none';
}

/** Problems with a payload3-global site block; empty when the adapter can write it safely. */
export function masalahPayload3(p: PanduLaman): string[] {
  const out: string[] = [];
  const bahasaSemua = new Set<string>();
  for (const [slot, bahasa] of Object.entries(p.medan)) {
    const senarai = Object.entries(bahasa);
    const halaman = new Set(senarai.map(([, m]) => m.laluan));
    if (halaman.size !== senarai.length) out.push(`pandu.medan.${slot}: each language needs its own page (one full save per locale)`);
    senarai.forEach(([kod, m], i) => {
      bahasaSemua.add(kod);
      const loc = localeDalam(m.laluan);
      if (i === 0 && loc !== null) out.push(`pandu.medan.${slot}.${kod}: the first language is the default locale (page without ?locale=), saved first`);
      if (i > 0 && loc !== kod) out.push(`pandu.medan.${slot}.${kod}: page must carry ?locale=${kod}`);
    });
  }
  const api = p.api_bahasa;
  if (api === undefined) return [...out, 'pandu.api_bahasa must give the public API path for each language'];
  const lalai = Object.keys(Object.values(p.medan)[0] ?? {})[0];
  for (const kod of bahasaSemua) {
    const laluan = api[kod];
    if (laluan === undefined) out.push(`pandu.api_bahasa.${kod} is missing`);
    else if (localeDalam(laluan) !== kod) out.push(`pandu.api_bahasa.${kod} must ask for locale=${kod}`);
    else if (kod !== lalai && !fallbackTiada(laluan)) out.push(`pandu.api_bahasa.${kod} must use fallback-locale=none so a copied default value fails the check`);
  }
  return out;
}

function teksAtauKosong(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/**
 * Read one slot from the site's public API, per language (K6). Sites with `api_bahasa` answer one locale per call
 * with the slot as a plain string (null = no value of its own); the others answer `{ slot: { ms, en } }` once.
 */
export async function bacaAwamSlot(p: PanduLaman, slot: string, ambil: (url: string) => Promise<unknown>): Promise<Record<string, string>> {
  const asas = p.asas.replace(/\/$/, '');
  const bahasa = Object.keys(p.medan[slot] ?? {});
  if (p.api_bahasa === undefined) {
    const badan = (await ambil(asas + p.api_awam)) as Record<string, unknown> | null;
    const nilai = (badan?.[slot] ?? {}) as Record<string, unknown>;
    return Object.fromEntries(bahasa.map((b) => [b, teksAtauKosong(nilai[b])]));
  }
  const out: Record<string, string> = {};
  for (const b of bahasa) {
    const laluan = p.api_bahasa[b];
    if (laluan === undefined) throw new Error(`no public API path for ${b}`);
    const badan = (await ambil(asas + laluan)) as Record<string, unknown> | null;
    out[b] = teksAtauKosong(badan?.[slot]);
  }
  return out;
}
