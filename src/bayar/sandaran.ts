// The first paid read, with route fallback (decision 0018). Routes come in the order config/sumber.json
// `bayaran_pertama.urutan` lists them. The next route is tried ONLY when the gateway answered 503 with
// `paymentSettled: false` (nothing was paid), or when the live catalogue marks the route `available: false`
// (nothing was sent). Any other outcome — a payment, a card refusal, a budget stop, an unknown result — ends the
// chain, so a fallback can never pay twice. Every attempt is one ledger line written by bacaBerbayar.
import type { Sumber } from '../config.js';
import { bacaBerbayar, type Alat, type Bacaan, type Keluaran } from './bayar.js';
import type { HasilBayar } from './hasil.js';

/** True when the catalogue says the route is up, false when it says it is not, null when it does not say. */
export type Katalog = (id: string) => Promise<boolean | null>;

export interface Cubaan {
  sumber: string;
  /** `langkau-katalog`: skipped before any call; otherwise the ledger line type of the attempt. */
  hasil: 'langkau-katalog' | Keluaran['baris']['jenis'];
  kod: string | null;
}

export interface HasilSandaran {
  akhir: Keluaran | null;
  cubaan: Cubaan[];
  /** Set when the funds check found no wallet able to pay the cheapest route: no attempt was made. */
  tiadaDana?: string;
}

/** An unsettled 503: the gateway took no money, so the same read may go to the next route. */
export function bolehSandar(h: HasilBayar | null): boolean {
  return h !== null && h.jenis === 'ralat' && h.statusHttp === 503 && h.selesai === false;
}

/** Ordered sources for the first payment; throws when the config has no `bayaran_pertama`. */
export function urutanSandaran(s: Sumber): Sumber['sumber'] {
  const bp = s.bayaran_pertama;
  if (!bp) throw new Error('config/sumber.json has no bayaran_pertama');
  return bp.urutan.map((id) => {
    const x = s.sumber.find((y) => y.id === id);
    if (!x) throw new Error(`bayaran_pertama names unknown source ${id}`);
    return x;
  });
}

/** Input for a route: the caller's (a shop's handle lives in its untracked site config), else the config default. */
export function inputUntuk(s: Sumber['sumber'][number], input: Readonly<Record<string, unknown>>): unknown {
  return input[s.id] ?? s.input_lalai ?? null;
}

export async function bayarBersandaran(
  c: Parameters<typeof bacaBerbayar>[0],
  alat: Alat,
  q: Omit<Bacaan, 'sumberId' | 'input'> & { input: Readonly<Record<string, unknown>> },
  katalog: Katalog,
  dana: { cukup: boolean; mesej: string | null },
): Promise<HasilSandaran> {
  if (!dana.cukup) return { akhir: null, cubaan: [], tiadaDana: dana.mesej ?? 'funds' };
  const cubaan: Cubaan[] = [];
  let lejar = [...q.lejar];
  for (const s of urutanSandaran(c.sumber)) {
    const input = inputUntuk(s, q.input);
    if (input === null) continue; // no input for this route (a shop with no TikTok): not an attempt
    if ((await katalog(s.id)) === false) {
      cubaan.push({ sumber: s.id, hasil: 'langkau-katalog', kod: 'available_false' });
      continue;
    }
    const k = await bacaBerbayar(c, alat, { ...q, sumberId: s.id, input, lejar });
    lejar = [...lejar, k.baris];
    cubaan.push({ sumber: s.id, hasil: k.baris.jenis, kod: typeof k.baris.kod === 'string' ? k.baris.kod : null });
    if (!bolehSandar(k.hasil)) return { akhir: k, cubaan };
  }
  return { akhir: null, cubaan };
}

/** Reads `available` per route id from the gateway catalogue (GET, free). A failed read says nothing (null). */
export function katalogDari(teks: string): Katalog {
  let peta = new Map<string, boolean>();
  try {
    const v = JSON.parse(teks) as { capabilities?: unknown };
    if (Array.isArray(v.capabilities)) {
      peta = new Map(
        v.capabilities
          .filter((x): x is { id: string; available: boolean } => typeof x === 'object' && x !== null && typeof (x as { id?: unknown }).id === 'string' && typeof (x as { available?: unknown }).available === 'boolean')
          .map((x) => [x.id, x.available]),
      );
    }
  } catch {
    // an unreadable catalogue skips nothing
  }
  return async (id) => peta.get(id) ?? null;
}
