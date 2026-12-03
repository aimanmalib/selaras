// "No secrets" (PRD §5.10, H5): no CMS password in the process environment, config, locales, ledger or logs.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../src/config.js';
import { semakEnv, semakFail } from '../src/peti/rahsia.js';

function ada<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('expected a value');
  return v;
}

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('no secrets', () => {
  it('the test process environment has no password-named variable', () => {
    expect(semakEnv(process.env)).toEqual([]);
  });

  it('config, locales and any ledger or log in state/ hold no password', () => {
    const tempat = ['config', 'locales', 'state/lejar', 'state/log'].map((d) => path.join(REPO_ROOT, d));
    expect(semakFail(tempat)).toEqual([]);
  });

  it('catches a planted password without printing it', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'selaras-rahsia-'));
    dirs.push(root);
    mkdirSync(path.join(root, 'lejar'));
    writeFileSync(path.join(root, 'lejar', 'a.jsonl'), '{"jenis":"ubah"}\n{"password":"tanam-ini"}\n');
    writeFileSync(path.join(root, 'b.log'), 'ok\n');
    const temuan = semakFail([root]);
    expect(temuan).toHaveLength(1);
    expect(ada(temuan[0]).di).toMatch(/a\.jsonl:2$/);
    expect(JSON.stringify(temuan)).not.toContain('tanam-ini');
    expect(semakEnv({ CMS_PASSWORD: 'x', PWD: '/home', KATA_LALUAN: 'y', HOME: '/h' }).map((t) => t.di).sort()).toEqual(['env:CMS_PASSWORD', 'env:KATA_LALUAN']);
  });
});
