// "No secrets" check (PRD §5.10, H5): no CMS password in the process environment, config, ledger or logs.
// It reports names and places only, never the value it found.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

export interface Temuan {
  di: string;
  sebab: string;
}

const ENV_NAME = /(^|_)(PASSWORD|PASSWD|PASS|PWD|KATA_?LALUAN|CMS_?(USER|LOGIN|SECRET))(_|$)/i;
const ENV_ALLOWED = new Set(['PWD', 'OLDPWD']);
const TEXT_KEY = /["']?\b(password|passwd|kata_?laluan|katalaluan|cms_?pass\w*)\b["']?\s*[:=]\s*["']?[^\s"',}]/i;

/** Environment variables whose names say they hold a password. */
export function semakEnv(env: NodeJS.ProcessEnv): Temuan[] {
  return Object.keys(env)
    .filter((k) => !ENV_ALLOWED.has(k) && ENV_NAME.test(k) && (env[k] ?? '') !== '')
    .map((k) => ({ di: `env:${k}`, sebab: 'environment variable named like a password' }));
}

function* failDalam(laluan: string): Generator<string> {
  let st;
  try {
    st = statSync(laluan);
  } catch {
    return;
  }
  if (st.isFile()) {
    yield laluan;
    return;
  }
  if (!st.isDirectory()) return;
  for (const nama of readdirSync(laluan).sort()) yield* failDalam(path.join(laluan, nama));
}

/** Text files (config JSON, ledger JSONL, logs) holding a password-like key with a value. Missing paths are skipped. */
export function semakFail(laluan: string[]): Temuan[] {
  const out: Temuan[] = [];
  for (const akar of laluan) {
    for (const fail of failDalam(akar)) {
      if (!/\.(json|jsonl|log|txt|env)$/i.test(fail)) continue;
      const baris = readFileSync(fail, 'utf8').split('\n');
      baris.forEach((b, i) => {
        if (TEXT_KEY.test(b)) out.push({ di: `${fail}:${i + 1}`, sebab: 'password-like key with a value' });
      });
    }
  }
  return out;
}
