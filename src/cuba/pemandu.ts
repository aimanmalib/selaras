// The vault driver behind a try-it run, picked by config/cuba.json "pemandu" (or SELARAS_CUBA_PEMANDU).
// "palsu": the fake vault and a fake copy of the demo shop admin, with synthetic credentials made for this run only.
//   The page labels it as simulated. "agentvault": the real adapter (decision 0017), and the check reads the demo
//   shop's public settings API over HTTPS, as the agent does on a real site.
import { randomBytes } from 'node:crypto';
import type { PanduLaman } from '../laman/pandu-jenis.js';
import { petiDariEnv } from '../peti/av-kilang.js';
import { PetiPalsu } from '../peti/palsu.js';
import { buatPeti } from '../peti/sesi.js';
import type { PemanduCuba } from './cuba-config.js';
import type { PemanduSedia } from './kerja.js';

function slotDwi(v: unknown): Record<string, string> {
  if (typeof v !== 'object' || v === null) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

export function pemanduPalsu(pandu: PanduLaman, tungguMs: number): PemanduSedia {
  const kelayakan = { emel: 'cuba@contoh.invalid', kata_laluan: randomBytes(18).toString('base64url') };
  const palsu = new PetiPalsu({ pandu, kelayakan });
  return { jenis: 'palsu', pandu, peti: buatPeti(palsu, { tungguMs }), bacaAwam: async (slot) => slotDwi(palsu.tetapanAwam()[slot]) };
}

export async function pemanduAgentVault(pandu: PanduLaman, tungguMs: number, env: NodeJS.ProcessEnv): Promise<PemanduSedia> {
  const backend = await petiDariEnv(env);
  if (backend === null) throw Object.assign(new Error('no Agent Vault key in this environment'), { kod: 'not_configured' });
  const api = pandu.asas.replace(/\/$/, '') + pandu.api_awam;
  return {
    jenis: 'agentvault',
    pandu,
    peti: buatPeti(backend, { tungguMs }),
    bacaAwam: async (slot) => {
      const j = await fetch(api, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
      if (!j.ok) throw new Error(`public settings answered ${j.status}`);
      return slotDwi(((await j.json()) as Record<string, unknown>)[slot]);
    },
  };
}

export function pilihPemandu(jenis: PemanduCuba, pandu: PanduLaman, tungguMs: number, env: NodeJS.ProcessEnv = process.env): () => Promise<PemanduSedia> {
  return jenis === 'palsu' ? async () => pemanduPalsu(pandu, tungguMs) : () => pemanduAgentVault(pandu, tungguMs, env);
}
