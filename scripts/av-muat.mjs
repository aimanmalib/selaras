// Downloads the Agent Vault SDK tarball for the image build (deploy/Dockerfile, AV_SDK=1), outside package-lock.json
// for the same reason as scripts/av-pasang.sh (decision 0017). Prints the SHA-256 it got; with an expected SHA-256
// given, a different file stops the build.
//   node scripts/av-muat.mjs <url> <out.tgz> [sha256]
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [url, keluar, jangka = ''] = process.argv.slice(2);
if (!url?.startsWith('https://') || !keluar) {
  console.error('usage: node scripts/av-muat.mjs <https url> <out.tgz> [sha256]');
  process.exit(2);
}
const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
if (!r.ok) {
  console.error(`sdk download answered ${r.status}`);
  process.exit(1);
}
const bait = Buffer.from(await r.arrayBuffer());
const sha = createHash('sha256').update(bait).digest('hex');
console.log(`sdk sha256 ${sha}`);
if (jangka !== '' && jangka !== sha) {
  console.error(`expected sha256 ${jangka}`);
  process.exit(1);
}
writeFileSync(keluar, bait);
