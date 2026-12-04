// Owner notes (PRD 5.7): a portal note titled `selaras <site> notis <text>` creates a proposal with that text (it still
// goes through the approval page). Only titles that start exactly with the prefix and were created after the configured
// time are looked at; bodies and other notes are never read or printed.
export interface ArahanNota {
  id: string;
  laman: string;
  teks: string;
}

const BENTUK = /^notis\s+(.+)$/s;

export function arahanDariNota(data: unknown, awalan: string, sejak: string, diproses: ReadonlySet<string>): ArahanNota[] {
  const senarai = Array.isArray(data) ? data : typeof data === 'object' && data !== null ? (data as { notes?: unknown }).notes : null;
  if (!Array.isArray(senarai)) return [];
  const mula = Date.parse(sejak);
  const out: ArahanNota[] = [];
  for (const n of senarai as unknown[]) {
    if (typeof n !== 'object' || n === null) continue;
    const { id, title, created } = n as Record<string, unknown>;
    if (typeof title !== 'string' || !title.startsWith(awalan)) continue;
    if (typeof id !== 'string' && typeof id !== 'number') continue;
    if (typeof created !== 'string' || !(Date.parse(created) > mula) || diproses.has(String(id))) continue;
    const baki = title.slice(awalan.length).trim();
    const ruang = baki.indexOf(' ');
    if (ruang < 1) continue;
    const laman = baki.slice(0, ruang);
    const m = BENTUK.exec(baki.slice(ruang + 1).trim());
    if (!/^[a-z0-9-]+$/.test(laman) || !m?.[1]) continue;
    out.push({ id: String(id), laman, teks: m[1].replace(/\s+/g, ' ').trim() });
  }
  return out;
}
