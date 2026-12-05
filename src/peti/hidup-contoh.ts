// `npm run hidup:contoh` (PRD K17): the live check of the real Agent Vault adapter on the sample site. Dry run first
// (K14: count selectors, fill nothing), then one write of the notice in both languages, then the site's public API
// must show it. Each session leaves an evidence file with counts and flags only (docs/proof/sesi/), never a value.
// The notice text comes from config/peti.json; nothing here reads the page after the token fill.
import type { PanduLaman } from '../laman/pandu-jenis.js';
import { larianKering, tulisSlot } from '../laman/pandu.js';
import { RalatPeti } from './ralat.js';
import type { RekodSesi } from './jenis.js';
import type { Peti } from './sesi.js';

export interface AlatHidup {
  peti: Peti;
  pandu: PanduLaman;
  panjangMaks: number;
  /** Notice templates per language; `{masa}` becomes the run's UTC time so each run writes something new. */
  templat: Record<string, string>;
  ambilAwam: (url: string) => Promise<unknown>;
  tulisBukti: (nama: string, rekod: RekodSesi) => void;
  log: (baris: string) => void;
  kini: () => Date;
}

function notisAwam(v: unknown): Record<string, string> | null {
  if (typeof v !== 'object' || v === null) return null;
  const n = (v as { notice?: unknown }).notice;
  return typeof n === 'object' && n !== null ? (n as Record<string, string>) : null;
}

/** 0 = PASS. 1 = FAIL with a reason. Vendor errors print their code (e.g. session_limit = try again in a minute). */
export async function hidupContoh(a: AlatHidup): Promise<number> {
  const masa = a.kini().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const nilai = Object.fromEntries(Object.entries(a.templat).map(([b, t]) => [b, t.replace('{masa}', masa)]));
  try {
    const kering = await larianKering(a.peti, a.pandu);
    a.tulisBukti('kering', kering.rekod);
    if (!kering.ok) {
      const salah = Object.entries(kering.kiraan).filter(([, n]) => n !== 1).map(([s, n]) => `${s}=${n}`);
      a.log(`FAIL dry run: ${kering.kod_ralat ?? salah.join(' ')}`);
      return 1;
    }
    const h = await tulisSlot(a.peti, a.pandu, 'notice', nilai, a.panjangMaks);
    a.tulisBukti('tulis', h.rekod);
    if (!h.ok) {
      a.log(`FAIL write: ${h.kod_ralat ?? 'not saved'}`);
      return 1;
    }
    if (!h.rekod.buta || h.rekod.tangkapan.selepas?.hitam !== true) {
      a.log('FAIL the session was not blind after the token fill');
      return 1;
    }
    const awam = notisAwam(await a.ambilAwam(a.pandu.asas.replace(/\/$/, '') + a.pandu.api_awam));
    const beza = Object.keys(nilai).filter((b) => awam?.[b] !== nilai[b]);
    if (beza.length > 0) {
      a.log(`FAIL public API does not show the notice in: ${beza.join(', ')}`);
      return 1;
    }
    a.log(`PASS signed in with vault tokens, wrote and saved the notice (${Object.keys(nilai).join(', ')}), public API shows it`);
    return 0;
  } catch (err) {
    if (err instanceof RalatPeti) {
      a.log(`FAIL ${err.kod} (${err.tindakan})`);
      return 1;
    }
    throw err;
  }
}
