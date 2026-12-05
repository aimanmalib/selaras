// Picks the vault backend for a run (PRD K17, decision 0017). With an Agent Vault key in the environment
// (~/.config/selaras/av.env, loaded by the run wrapper) the real adapter is built over the SDK, imported here and
// nowhere else. Without a key there is no vault on this host and the caller says so; the fake is for tests only.
import { REPO_ROOT, loadPeti } from '../config.js';
import { PetiAgentVault, type SdkAv } from './agentvault.js';

export type MuatModul = (nama: string) => Promise<unknown>;

const muatLalai: MuatModul = (nama) => import(nama);

export class RalatSdkTiada extends Error {
  override name = 'RalatSdkTiada';
}

function bentukSdk(m: unknown): m is SdkAv {
  if (typeof m !== 'object' || m === null) return false;
  const r = m as Record<string, unknown>;
  const chromium = r.chromium as Record<string, unknown> | undefined;
  return typeof r.tokensForUrl === 'function' && typeof chromium?.launch === 'function';
}

/** The real backend when SELF_AGENT_PAY_API_KEY is set, null when it is not. A missing SDK is an error, not a fallback. */
export async function petiDariEnv(env: NodeJS.ProcessEnv, muat: MuatModul = muatLalai, root = REPO_ROOT): Promise<PetiAgentVault | null> {
  const apiKey = env.SELF_AGENT_PAY_API_KEY;
  if (apiKey === undefined || apiKey === '') return null;
  const cfg = loadPeti(root);
  let modul: unknown;
  try {
    modul = await muat(cfg.sdk_modul);
  } catch {
    throw new RalatSdkTiada(`${cfg.sdk_modul} is not installed: run npm run av:pasang`);
  }
  if (!bentukSdk(modul)) throw new RalatSdkTiada(`${cfg.sdk_modul} does not export tokensForUrl and chromium.launch`);
  const proxyUrl = env.SELF_AGENT_PAY_PROXY_URL !== undefined && env.SELF_AGENT_PAY_PROXY_URL !== '' ? env.SELF_AGENT_PAY_PROXY_URL : cfg.proxy_url;
  return new PetiAgentVault(modul, { apiKey, proxyUrl });
}
