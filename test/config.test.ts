import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ConfigError,
  checkBajet,
  checkJadual,
  checkRantaian,
  loadBajet,
  loadJadual,
  loadLaman,
  loadModel,
  loadRantaian,
  loadSumber,
  mayTransact,
} from '../src/config.js';
import { checkConfig, main } from '../src/cli.js';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tempRoot(files: Record<string, unknown>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'selaras-config-'));
  dirs.push(root);
  for (const [name, body] of Object.entries(files)) {
    const full = path.join(root, 'config', name);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, typeof body === 'string' ? body : JSON.stringify(body));
  }
  return root;
}

describe('config files in the repo', () => {
  it('all load and pass their checks', () => {
    expect(() => {
      loadRantaian();
      loadBajet();
      loadSumber();
      loadModel();
      loadJadual();
      loadLaman('contoh');
    }).not.toThrow();
    expect(checkConfig()[0]).toBe('config: OK');
  });

  it('the chain is Celo mainnet', () => {
    expect(loadRantaian().rantai_id).toBe(42220);
  });
});

describe('config checks (shape, not owner values)', () => {
  const rantaian = {
    rantai_id: 42220,
    nama: 'Celo mainnet',
    rpc: ['https://rpc.example'],
    kod_atribusi: null,
    dompet_ejen: `0x${'1'.repeat(40)}`,
    dompet_peti: null,
    registri_identiti: `0x${'2'.repeat(40)}`,
    id_ejen: null,
    usdt_kontrak: `0x${'3'.repeat(40)}`,
    usdt_perpuluhan: 6,
    penerima_buy: `0x${'4'.repeat(40)}`,
    fasilitator_x402: `0x${'5'.repeat(40)}`,
    laluan_kunci: '~/.config/selaras/ejen.key',
  };

  it('accepts a well-formed chain file', () => {
    expect(checkRantaian(rantaian).rantai_id).toBe(42220);
  });

  it('refuses a testnet chain id', () => {
    expect(() => checkRantaian({ ...rantaian, rantai_id: 11142220 })).toThrow(ConfigError);
  });

  it('refuses a malformed wallet address', () => {
    expect(() => checkRantaian({ ...rantaian, dompet_ejen: '0x123' })).toThrow(/dompet_ejen/);
  });

  it('refuses limits that shrink over time', () => {
    const bajet = {
      mata_wang: 'USD',
      had_kad_agent_vault: { per_bayaran: 0.5, mingguan: 0.25, tiga_puluh_hari: 1 },
      kuota_dompet_a: { bayaran: 5, hari_berguling: 30 },
      dasar_dompet: 'av-dahulu',
    };
    expect(() => checkBajet(bajet)).toThrow(/limits must grow/);
  });

  it('refuses a run time that is not HH:MM', () => {
    expect(() => checkJadual({ zon_waktu: 'UTC', larian: ['9:10'], pemeriksa_minit: 5, tamat: '2026-12-12' })).toThrow(/HH:MM/);
  });

  it('names the file when JSON is broken', () => {
    const root = tempRoot({ 'rantaian.json': '{ not json' });
    expect(() => loadRantaian(root)).toThrow(/config\/rantaian.json/);
  });

  it('refuses a site file whose id does not match its name', () => {
    const root = tempRoot({ 'laman/contoh.json': { id: 'lain', nama: 'X', jenis: 'contoh', panggil_model: false, slot: { notice: { panjang_maks: 140 } } } });
    expect(() => loadLaman('contoh', root)).toThrow(/match the file name/);
  });

  it('refuses a site id that could leave the config folder', () => {
    expect(() => loadLaman('../rantaian')).toThrow(ConfigError);
  });
});

describe('attribution guard (PRD §0.3)', () => {
  it('blocks transactions while the tag is missing or blank', () => {
    expect(mayTransact({ kod_atribusi: null })).toBe(false);
    expect(mayTransact({ kod_atribusi: '  ' })).toBe(false);
    expect(mayTransact({ kod_atribusi: 'abc123' })).toBe(true);
  });
});

describe('cli', () => {
  it('returns 2 for an unknown command and 0 for help', async () => {
    expect(await main(['nope'])).toBe(2);
    expect(await main(['help'])).toBe(0);
  });
});
