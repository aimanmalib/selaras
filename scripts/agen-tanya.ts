// Ask Selaras, as an outside agent, whether a shop's site is in step with its Instagram.
//   npm run agen:tanya -- --laman contoh [--kunci <file>] [--url https://selaras.sasateguh.com]
// With --kunci the request is signed by the registered Self Agent ID key in that file (it is read, never printed).
// Without it a fresh random key signs: an agent with no human behind it, which the gate refuses with 403.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { SelfAgent } from '@selfxyz/agent-sdk';

function hujah(nama: string): string | undefined {
  const i = process.argv.indexOf(`--${nama}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const laman = hujah('laman') ?? 'contoh';
const asal = hujah('url') ?? 'https://selaras.sasateguh.com';
const failKunci = hujah('kunci');
const kunci = failKunci
  ? readFileSync(failKunci.replace(/^~(?=\/)/, homedir()), 'utf8').trim()
  : `0x${Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')}`;

const ejen = new SelfAgent({ privateKey: kunci, network: 'mainnet' });
const jawapan = await ejen.fetch(`${asal}/api/agen/semak`, { method: 'POST', body: JSON.stringify({ laman }) });
console.log(JSON.stringify({ ejen: failKunci ? 'registered' : 'unregistered (random key)', status: jawapan.status, jawapan: await jawapan.json() }));
process.exitCode = jawapan.ok ? 0 : 1;
