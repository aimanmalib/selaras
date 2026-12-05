// Wiring for `selaras hidup-contoh` (npm run hidup:contoh): real adapter from the environment, the sample site's
// selectors from config/laman/contoh.json, evidence files in docs/proof/sesi/ (counts and flags only).
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, loadLaman, loadPeti } from '../config.js';
import type { PanduLaman } from '../laman/pandu-jenis.js';
import { petiDariEnv } from './av-kilang.js';
import { hidupContoh } from './hidup-contoh.js';
import { buatPeti } from './sesi.js';

export async function arahanHidupContoh(env: NodeJS.ProcessEnv, root = REPO_ROOT): Promise<number> {
  const backend = await petiDariEnv(env, undefined, root);
  if (backend === null) {
    console.error('hidup-contoh needs an Agent Vault key (SELF_AGENT_PAY_API_KEY, from ~/.config/selaras/av.env)');
    return 3;
  }
  const cfg = loadPeti(root);
  const laman = loadLaman('contoh', root);
  if (laman.pandu === undefined) throw new Error('config/laman/contoh.json has no pandu block');
  const folder = path.join(root, 'docs', 'proof', 'sesi');
  const kini = new Date();
  return hidupContoh({
    peti: buatPeti(backend, { tungguMs: cfg.tunggu_ms }),
    pandu: laman.pandu as PanduLaman,
    panjangMaks: laman.slot.notice?.panjang_maks ?? 0,
    templat: cfg.hidup_contoh,
    ambilAwam: async (url) => {
      const r = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
      if (!r.ok) throw new Error(`public API answered ${r.status}`);
      return (await r.json()) as unknown;
    },
    tulisBukti: (nama, rekod) => {
      mkdirSync(folder, { recursive: true });
      const fail = `${kini.toISOString().replace(/[:.]/g, '-')}-contoh-${nama}.json`;
      writeFileSync(path.join(folder, fail), JSON.stringify({ laman: 'contoh', backend: 'agentvault', ...rekod }, null, 2) + '\n');
    },
    log: (b) => console.log(b),
    kini: () => kini,
  });
}
