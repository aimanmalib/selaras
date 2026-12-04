// Messages to the owner (PRD 5.7 as amended by REDTEAM R15). The app only appends to state/notis-keluar.jsonl; the
// host wrapper sends each line with ~/bin/notify.sh. A line asking the owner to act is `warn` with
// NOTIFY_PEMILIK=suruh-hantar (so it is not held in the 3-hour digest); summaries are `info`.
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

export interface Notis {
  masa: string;
  tahap: 'warn' | 'info';
  /** Set only on lines that need the owner to act. */
  pemilik: 'suruh-hantar' | null;
  laman: string;
  mesej: string;
}

export function notisTindakan(laman: string, mesej: string, kini: Date): Notis {
  return { masa: kini.toISOString(), tahap: 'warn', pemilik: 'suruh-hantar', laman, mesej };
}

export function notisInfo(laman: string, mesej: string, kini: Date): Notis {
  return { masa: kini.toISOString(), tahap: 'info', pemilik: null, laman, mesej };
}

export function tulisNotis(fail: string, n: Notis): void {
  if (/[\r\n]/.test(n.mesej)) throw new Error('a notice is one line');
  mkdirSync(path.dirname(fail), { recursive: true });
  appendFileSync(fail, `${JSON.stringify(n)}\n`, { mode: 0o600 });
}
