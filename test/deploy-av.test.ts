// Live try-it runs through the real vault (decision 0023): the image adds the SDK only when asked (AV_SDK=1), and
// only deploy.sh hands the container the key, as an env file from outside the repo. The SDK stays out of the lockfile.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const baca = (f: string): string => readFileSync(path.join(root, f), 'utf8');

describe('Agent Vault in the deployed image', () => {
  const docker = baca('deploy/Dockerfile');
  const deploy = baca('deploy/deploy.sh');

  it('adds the SDK only behind AV_SDK=1, in its own folder, and checks it loads', () => {
    expect(docker).toMatch(/^ARG AV_SDK=0$/m);
    expect(docker).toContain('if [ "$AV_SDK" = 1 ]');
    expect(docker).toContain('/opt/av');
    expect(docker).toContain("import('@agentvault/playwright')");
  });

  it('keeps the SDK out of the lockfile and the key out of the image', () => {
    expect(baca('package-lock.json')).not.toContain('@agentvault/playwright');
    expect(docker).not.toMatch(/SELF_AGENT_PAY_API_KEY|av\.env/);
    expect(baca('.dockerignore')).toMatch(/^\*\.env$/m);
  });

  it('gives the live container the key file and the real driver only when the host has the key', () => {
    expect(deploy).toMatch(/AV_ENV="\$\{SELARAS_AV_ENV:-\$HOME\/\.config\/selaras\/av\.env\}"/);
    expect(deploy).toContain('AV_RUN=(--env-file "$AV_ENV" -e SELARAS_CUBA_PEMANDU=agentvault)');
    expect(deploy).toContain('"${AV_RUN[@]}"');
    expect(deploy).toContain('"${AV_BUILD[@]}"');
    // The probe runs without a network and without the key.
    const probe = deploy.slice(deploy.indexOf('probe() {'), deploy.indexOf('run_container() {'));
    expect(probe).not.toContain('AV_RUN');
  });
});
