// Turns a buy answer for an Instagram posts read into the small record Selaras keeps (PRD K34:
// post id, URL, time, caption; no images, no comments, no other accounts). The shape was measured
// in the buy sandbox on 2 Dec 2026 (docs/decisions/0002-instagram-posts-route.md).

export class SumberError extends Error {
  override name = 'SumberError';
}

export interface Pos {
  id: string;
  kod: string;
  url: string;
  /** ISO time in UTC. */
  masa: string;
  /** Empty string when the post has no caption. */
  kapsyen: string;
}

export interface BacaanPos {
  pos: Pos[];
  lagi: boolean;
  transaksi: string | null;
}

export interface RalatPembekal {
  ralat: string;
  bolehCubaSemula: boolean;
  bayaranSelesai: boolean;
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** The gateway answers a failed upstream call with a JSON error body; name it instead of parsing it as data. */
export function ralatPembekal(v: unknown): RalatPembekal | null {
  if (!isObj(v) || typeof v.error !== 'string' || 'output' in v) return null;
  return {
    ralat: v.error,
    bolehCubaSemula: v.retryable === true,
    bayaranSelesai: v.paymentSettled === true,
  };
}

function satuPos(item: unknown, i: number): Pos {
  if (!isObj(item)) throw new SumberError(`item ${i} is not an object`);
  const { id, code, taken_at: takenAt, caption } = item;
  if (typeof id !== 'string' || id === '') throw new SumberError(`item ${i} has no id`);
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) throw new SumberError(`item ${i} has no usable code`);
  if (typeof takenAt !== 'number' || !Number.isFinite(takenAt) || takenAt <= 0) {
    throw new SumberError(`item ${i} has no taken_at`);
  }
  let kapsyen = '';
  if (caption !== null && caption !== undefined) {
    if (!isObj(caption) || typeof caption.text !== 'string') throw new SumberError(`item ${i} caption has no text`);
    kapsyen = caption.text;
  }
  return {
    id,
    kod: code,
    url: `https://www.instagram.com/p/${code}/`,
    masa: new Date(takenAt * 1000).toISOString(),
    kapsyen,
  };
}

export function bacaPos(v: unknown): BacaanPos {
  const ralat = ralatPembekal(v);
  if (ralat) throw new SumberError(`provider answered ${ralat.ralat}`);
  if (!isObj(v) || !isObj(v.output)) throw new SumberError('answer has no output object');
  const { items, more_available: lagi } = v.output;
  if (!Array.isArray(items)) throw new SumberError('output has no items list');
  return {
    pos: items.map(satuPos),
    lagi: lagi === true,
    transaksi: typeof v.transaction === 'string' ? v.transaction : null,
  };
}

/** Posts taken within the last `hari` days of `kini`, newest first. */
export function dalamTempoh(pos: readonly Pos[], kini: Date, hari: number): Pos[] {
  const mula = kini.getTime() - hari * 86_400_000;
  return pos
    .filter((p) => {
      const t = Date.parse(p.masa);
      return t >= mula && t <= kini.getTime();
    })
    .sort((a, b) => Date.parse(b.masa) - Date.parse(a.masa));
}
