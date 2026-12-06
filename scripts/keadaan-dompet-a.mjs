// Reads wallet A's state before and after a spending-rule test (JURI-P3 JD1): the USDT balance of the Agent Vault
// wallet on Celo mainnet (RPC from config/rantaian.json) and whether the Agent Vault token catalogue still lists the
// agent wallet (a paused card drops `wallets`). Only counts and the wallet address are written: no e-mail, no handle,
// no key. Usage: node scripts/keadaan-dompet-a.mjs <out.json> [label]   (needs SELF_AGENT_PAY_API_KEY in the env)
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, erc20Abi, formatUnits, http } from 'viem';
import { celo } from 'viem/chains';

const [keluar, label = 'state'] = process.argv.slice(2);
if (!keluar) throw new Error('usage: keadaan-dompet-a.mjs <out.json> [label]');
const r = JSON.parse(readFileSync(new URL('../config/rantaian.json', import.meta.url), 'utf8'));

async function baki() {
  for (const rpc of r.rpc) {
    try {
      const k = createPublicClient({ chain: celo, transport: http(rpc, { timeout: 15_000 }) });
      const v = await k.readContract({ address: r.usdt_kontrak, abi: erc20Abi, functionName: 'balanceOf', args: [r.dompet_peti] });
      return { rpc, usdt: formatUnits(v, r.usdt_perpuluhan) };
    } catch {
      /* next RPC */
    }
  }
  return { rpc: null, usdt: null };
}

async function katalog() {
  const kunci = process.env.SELF_AGENT_PAY_API_KEY;
  const asas = process.env.SELF_AGENT_PAY_API_URL;
  if (!kunci || !asas) return { dibaca: false };
  const j = await fetch(`${asas.replace(/\/$/, '')}/v1/tokens`, { headers: { authorization: `Bearer ${kunci}` }, signal: AbortSignal.timeout(20_000) });
  if (!j.ok) return { dibaca: false, status_http: j.status };
  const v = await j.json();
  const w = Array.isArray(v.wallets) ? v.wallets : [];
  return { dibaca: true, status_http: j.status, wallets_ada: w.length > 0, bilangan_dompet: w.length };
}

const b = await baki();
const hasil = { masa: new Date().toISOString(), label, dompet: r.dompet_peti, rangkaian: 'celo', baki_usdt: b.usdt, rpc: b.rpc, katalog_agent_vault: await katalog() };
writeFileSync(keluar, `${JSON.stringify(hasil, null, 2)}\n`);
console.log(JSON.stringify(hasil));
