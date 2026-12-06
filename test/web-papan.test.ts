import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { binaApp, binaKonteks, type Konteks } from '../src/web/pelayan.js';
import { baris as barisLejar, tambah } from '../src/lejar/lejar.js';
import { ciptaKelulusan } from '../src/ejen/kelulusan.js';
import { awam, bacaTapisan, kunciKod, loadBukti, pautanHash, ringkasan, statusBukti, tapisLejar, urlBukti } from '../src/web/papan-data.js';
import { checkWeb, loadWeb } from '../src/web/web-config.js';
import { loadKad } from '../src/config.js';

const HASH = `0x${'ab'.repeat(32)}`;
const KINI = Date.parse('2026-12-04T05:00:00Z');

let tmp: string;
let k: Konteks;
let app: FastifyInstance;

function bina(): void {
  k = binaKonteks({
    folderContoh: path.join(tmp, 'contoh'),
    folderLejar: path.join(tmp, 'lejar'),
    failKelulusan: path.join(tmp, 'kelulusan', 'kelulusan.json'),
    jam: () => KINI,
  });
  app = binaApp(k);
}

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'selaras-papan-'));
  bina();
});

afterEach(async () => {
  await app.close();
  rmSync(tmp, { recursive: true, force: true });
});

function tulis(jenis: Parameters<typeof barisLejar>[0], medan: Record<string, unknown>, laman = 'contoh', masa = '2026-12-04T01:00:00Z'): void {
  tambah(path.join(tmp, 'lejar'), barisLejar(jenis, 'r1', laman, medan, new Date(masa)));
}

describe('dashboard pages', () => {
  it('serves every page in English and Malay with full meta', async () => {
    tulis('sah', { kerja: 'k1', slot: 'notice', nilai: { ms: 'Tutup Isnin', en: 'Closed Monday' } });
    for (const url of ['/lejar', '/ms/lejar', '/bukti', '/ms/bukti', '/cuba', '/ms/cuba', '/kerja/k1', '/ms/kerja/k1']) {
      const r = await app.inject(url);
      expect(r.statusCode, url).toBe(200);
      expect(r.body, url).toMatch(/<meta name="description" content="[^"]+">/);
      expect(r.body, url).toMatch(/<meta property="og:image" content="https:\/\/[^"]+\/og\.png\?v=/);
      expect(r.body, url).toContain('<meta name="twitter:card" content="summary_large_image">');
      expect(r.body, url).toContain(`rel="canonical" href="${k.web.asal_awam}${url}"`);
      expect(r.body, url).toContain(`<html lang="${url.startsWith('/ms') ? 'ms' : 'en'}">`);
    }
  });

  it('shows labelled sample rows only while the ledger is empty', async () => {
    const kosong = await app.inject('/lejar');
    expect(kosong.body).toContain('contoh-label');
    expect((await app.inject('/lejar.json')).json().contoh).toBe(true);
    tulis('ralat', { kod: 'upstream_exhausted', sandbox: true });
    const ada = await app.inject('/lejar');
    expect(ada.body).not.toContain('contoh-label');
    const j = (await app.inject('/lejar.json')).json();
    expect(j.contoh).toBe(false);
    expect(j.baris).toHaveLength(1);
  });

  it('filters by type and ignores unknown filter values', async () => {
    tulis('ralat', { kod: 'x' });
    tulis('bayar', { jumlah: '0.005', hash: HASH, rangkaian: 'celo' }, 'contoh', '2026-12-03T01:00:00Z');
    const j = (await app.inject('/lejar.json?jenis=bayar')).json();
    expect(j.baris.map((b: { jenis: string }) => b.jenis)).toEqual(['bayar']);
    expect((await app.inject('/lejar.json?jenis=<script>')).json().baris).toHaveLength(2);
    const html = (await app.inject('/lejar')).body;
    expect(html).toContain(`https://celoscan.io/tx/${HASH}`);
  });

  it('answers 404 for a job the ledger does not hold', async () => {
    expect((await app.inject('/kerja/tiada-ini')).statusCode).toBe(404);
    expect((await app.inject('/kerja/..%2Fetc')).statusCode).toBe(404);
  });

  it('serves the ERC-8004 registration file', async () => {
    const r = await app.inject('/agent.json');
    expect(r.statusCode).toBe(200);
    expect(r.json().type).toContain('eip-8004');
    expect(Array.isArray(r.json().registrations)).toBe(true);
  });

  it('proof page says recorded only when the evidence exists', async () => {
    const html = (await app.inject('/bukti')).body;
    expect(html).toContain('T1');
    expect(html).toContain('U5');
    expect(html).toContain('id="had"');
  });

  it('lists Agent Vault refusals and rule-test holds with links to their proof files, not ordinary approval requests (JD1)', async () => {
    const asas = { dompet: 'A', rangkaian: 'celo', sandbox: false };
    tulis('ditolak-had', { ...asas, harga: 0.019, kod: 'limit_reached', rekod: 'docs/proof/had/b.json' }, 'contoh', '2026-12-06T19:05:38Z');
    tulis('menunggu-pemilik', { ...asas, harga: 0.003606, kod: 'pending', ujian_had: true, rekod: 'docs/proof/had/a.json' }, 'contoh', '2026-12-06T19:05:13Z');
    tulis('menunggu-pemilik', { ...asas, id_kelulusan: 'x' }, 'contoh', '2026-12-06T09:20:06Z');
    const html = (await app.inject('/bukti')).body;
    const had = html.slice(html.indexOf('id="had"'));
    expect(had).toContain('/blob/main/docs/proof/had/b.json');
    expect(had).toContain('/blob/main/docs/proof/had/a.json');
    expect(had).toContain('Held');
    expect(had).toContain('0.019 USD₮');
    expect(had.match(/<li>/g)?.length).toBe(2);
    expect(had.indexOf('b.json')).toBeLessThan(had.indexOf('a.json'));
  });

  it('stamps "Limit" in the hero only on the amount Agent Vault refused, never on a paid read (JD3)', async () => {
    const kanvas = async () => {
      const m = /data-lejar="([^"]*)"/.exec((await app.inject('/')).body);
      return JSON.parse((m?.[1] ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')) as { baris: [string, string, string, number][] };
    };
    const asas = { dompet: 'A', rangkaian: 'celo', sandbox: false };
    tulis('bayar', { ...asas, harga: 0.007, hash: HASH, ujian_had: true }, 'contoh', '2026-12-06T09:22:55Z');
    expect((await kanvas()).baris.some((b) => b[3] === 0)).toBe(false);
    tulis('ditolak-had', { ...asas, harga: 0.019, kod: 'limit_reached' }, 'contoh', '2026-12-06T19:05:38Z');
    const cop = (await kanvas()).baris.filter((b) => b[3] === 0);
    expect(cop.map((b) => b[2])).toEqual(['0.019']);
  });
});

describe('ledger page: mainnet first (JB1)', () => {
  it('hides testnet lines by default and shows a designed empty state', async () => {
    tulis('ralat', { kod: 'upstream_exhausted', sandbox: true, rangkaian: 'celo-sepolia' });
    tulis('ralat', { kod: 'http_503', sandbox: true, rangkaian: 'celo-sepolia' });
    for (const [url, bukti] of [['/lejar', '/bukti'], ['/ms/lejar', '/ms/bukti']] as const) {
      const r = await app.inject(url);
      expect(r.statusCode).toBe(200);
      expect(r.body).toContain('class="papan-nota kosong"');
      expect(r.body).toContain(`href="${bukti}"`);
      expect(r.body).toContain('?rangkaian=testnet');
      expect(r.body).not.toContain('class="j-ralat"');
      expect(r.body).not.toMatch(/upstream_exhausted|http_503/);
    }
  });

  it('shows testnet lines behind the filter with readable sentences, never raw codes', async () => {
    tulis('ralat', { kod: 'upstream_exhausted', sandbox: true, rangkaian: 'celo-sepolia' });
    tulis('ralat', { kod: 'http_503', sandbox: true, rangkaian: 'celo-sepolia' });
    tulis('ralat', { kod: 'sesuatu_baharu', sandbox: true, rangkaian: 'celo-sepolia' });
    const r = await app.inject('/lejar?rangkaian=testnet');
    expect(r.body.match(/class="j-ralat"/g)).toHaveLength(3);
    expect(r.body).not.toMatch(/upstream_exhausted|http_503|sesuatu_baharu/);
    expect(r.body).toContain(String(k.mesej.en['kod.upstream_exhausted']).replace(/'/g, '&#39;'));
    expect(r.body).toContain(String(k.mesej.en['kod.http']).replace(/'/g, '&#39;'));
    expect(r.body).toContain(k.mesej.en['kod._lain']);
  });

  it('keeps mainnet lines in the default view', async () => {
    tulis('ralat', { kod: 'x', sandbox: true });
    tulis('bayar', { jumlah: '0.005', hash: HASH, rangkaian: 'celo' });
    const r = await app.inject('/lejar');
    expect(r.body).toContain('class="j-bayar"');
    expect(r.body).not.toContain('class="j-ralat"');
    expect((await app.inject('/lejar?rangkaian=semua')).body).toContain('class="j-ralat"');
  });
});

describe('agent card image and favicon (JB1)', () => {
  it('serves the image the agent card names as a PNG, and /favicon.ico', async () => {
    const imej = new URL(loadKad().imej);
    const r = await app.inject(imej.pathname);
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toBe('image/png');
    expect(r.rawPayload.subarray(1, 4).toString()).toBe('PNG');
    const kad = (await app.inject('/agent.json')).json() as { image?: string };
    expect(kad.image).toBe(imej.href);
    const f = await app.inject('/favicon.ico');
    expect(f.statusCode).toBe(200);
    expect(f.headers['content-type']).toBe('image/x-icon');
  });
});

describe('approval page', () => {
  it('is not indexed, approves once with edits, then refuses the same link', async () => {
    const { token } = ciptaKelulusan(k.kelulusan, { id: 'k9', laman: 'contoh', slot: 'notice', teks: { ms: 'Tutup', en: 'Closed' }, sumber: 'pos-1' }, new Date(KINI), 72);
    const g = await app.inject(`/lulus/${token}`);
    expect(g.statusCode).toBe(200);
    expect(g.headers['x-robots-tag']).toMatch(/noindex/);
    expect(g.body).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(g.body).toContain('Tutup');
    const borang = new URLSearchParams({ keputusan: 'lulus', ms: 'Tutup Isnin', en: 'Closed Monday' }).toString();
    const p = await app.inject({ method: 'POST', url: `/lulus/${token}`, payload: borang, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect(p.statusCode).toBe(200);
    expect(k.kelulusan.semua()[0]?.status).toBe('lulus');
    expect(k.kelulusan.semua()[0]?.kerja.teks.en).toBe('Closed Monday');
    const lagi = await app.inject({ method: 'POST', url: `/lulus/${token}`, payload: borang, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect(lagi.statusCode).toBe(410);
  });

  it('answers 404 for an unknown token', async () => {
    expect((await app.inject('/lulus/bukan-token')).statusCode).toBe(404);
  });

  it('robots.txt keeps /lulus/ out and lets preview bots in', async () => {
    const r = (await app.inject('/robots.txt')).body;
    expect(r).toContain('Disallow: /lulus/');
    expect(r).toMatch(/User-agent: WhatsApp\nAllow: \//);
  });
});

describe('dashboard data', () => {
  const web = loadWeb();
  const b = (jenis: string, medan: Record<string, unknown> = {}, laman = 'contoh') =>
    ({ masa: '2026-12-04T00:00:00Z', id: jenis, larian: 'r', laman, jenis, ...medan }) as Parameters<typeof awam>[0];

  it('drops caption text for sites without permission (K34)', () => {
    expect(awam(b('pos', { kapsyen: 'x' }, 'lain'), web).kapsyen).toBeUndefined();
    expect(awam(b('pos', { kapsyen: 'x' }, web.papan.kapsyen_awam[0]), web).kapsyen).toBe('x');
  });

  it('counts only real (non-sandbox) payments with a hash', () => {
    const r = ringkasan([b('bayar', { hash: HASH }), b('bayar', { hash: HASH, sandbox: true }), b('bayar'), b('sah'), b('ditolak-had')]);
    expect(r).toEqual({ bayar: 1, sah: 1, had: 1 });
  });

  it('links hashes only to configured explorers', () => {
    expect(pautanHash(b('bayar', { hash: HASH, rangkaian: 'tiada' }), web)).toBeNull();
    expect(pautanHash(b('bayar', { hash: 'bukan' }), web)).toBeNull();
  });

  it('maps error codes to text keys, never to the raw code', () => {
    const ada = (x: string): boolean => ['kod.upstream_exhausted', 'peti.limit_reached'].includes(x);
    expect(kunciKod('upstream_exhausted', ada)).toBe('kod.upstream_exhausted');
    expect(kunciKod('limit_reached', ada)).toBe('peti.limit_reached');
    expect(kunciKod('http_502', ada)).toBe('kod.http');
    expect(kunciKod('<b>', ada)).toBe('kod._lain');
    expect(bacaTapisan({ rangkaian: 'testnet' }).rangkaian).toBe('testnet');
    expect(bacaTapisan({ rangkaian: 'x' }).rangkaian).toBeUndefined();
  });

  it('caps and filters rows', () => {
    const semua = [b('ralat'), b('bayar'), b('ralat')];
    expect(tapisLejar(semua, bacaTapisan({ jenis: 'ralat' }), 1)).toHaveLength(1);
    expect(bacaTapisan({ hari: '2026-12-04', laman: 'A B' })).toEqual({ hari: '2026-12-04' });
  });

  it('proof status needs real evidence', () => {
    const bukti = loadBukti();
    const t2 = bukti.baris.find((r) => r.id === 'T2');
    const u4 = bukti.baris.find((r) => r.id === 'U4');
    expect(t2 && u4).toBeTruthy();
    if (!t2 || !u4) return;
    expect(statusBukti(t2, [b('bayar', { sandbox: true, rangkaian: 'celo-sepolia' })], null)).toBe('belum');
    expect(statusBukti(t2, [b('bayar', { rangkaian: 'celo', hash: HASH })], null)).toBe('ada');
    expect(statusBukti(u4, [], null)).toBe('belum');
    expect(statusBukti(u4, [], 'kod')).toBe('ada');
    expect(urlBukti('repo:docs/x', 'https://g/r')).toBe('https://g/r/tree/main/docs/x');
    expect(urlBukti('repo:', 'https://g/r')).toBe('https://g/r');
  });
});

describe('home page judge sections (JB5)', () => {
  it('links every track row T1–T6 to its row on /bukti and claims nothing without evidence', async () => {
    for (const [url, p, belum] of [['/', '', 'Not yet recorded'], ['/ms', '/ms', 'Belum direkod']] as const) {
      const html = (await app.inject(url)).body;
      for (const id of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']) expect(html, `${url} ${id}`).toContain(`href="${p}/bukti#${id}" data-bukti="${id}"`);
      // An empty ledger: T3 needs Agent Vault's own refusal in the ledger, so it must say "not yet", never "Recorded".
      expect(html).toContain(belum);
      expect(html).not.toMatch(/data-bukti="T3">(?:(?!data-bukti)[\s\S]){0,400}stamp ok/);
    }
    const bukti = (await app.inject('/bukti')).body;
    for (const id of ['T1', 'T6']) expect(bukti).toContain(`<tr id="${id}">`);
  });

  it('asks the five FAQ questions with prices taken from config, in both languages', async () => {
    for (const url of ['/', '/ms']) {
      const html = (await app.inject(url)).body;
      expect(html.match(/<details>/g)?.length, url).toBe(5);
      expect(html).toContain(`${k.contoh.baca} USD₮`);
      expect(html).toContain(`${k.bajet.had_kad_agent_vault.per_bayaran} USD₮`);
      expect(html).toContain(String(k.saluran.kelulusan.tamat_jam));
      expect(html).not.toMatch(/\{\w+\}/);
      expect(html).toContain('id="jujur-h"');
    }
  });

  it('keeps the video link hidden until a video URL is configured', async () => {
    const konteks = () => binaKonteks({ folderContoh: path.join(tmp, 'contoh'), folderLejar: path.join(tmp, 'lejar'), failKelulusan: path.join(tmp, 'kelulusan', 'kelulusan.json'), jam: () => KINI });
    await app.close();
    k = konteks();
    k.web = { ...k.web, papan: { ...k.web.papan, video_url: '' } };
    app = binaApp(k);
    expect((await app.inject('/')).body).not.toContain('data-video');
    await app.close();
    k = konteks();
    k.web = { ...k.web, papan: { ...k.web.papan, video_url: 'https://www.youtube.com/watch?v=abc' } };
    app = binaApp(k);
    expect((await app.inject('/')).body).toContain('href="https://www.youtube.com/watch?v=abc" data-video');
    expect((await app.inject('/')).body).not.toContain('<video');
  });

  it('embeds a direct video file and lets the page policy load it from that origin only', async () => {
    const url = 'https://cdn.jsdelivr.net/gh/x/y@abc/video/demo.mp4';
    await app.close();
    k = binaKonteks({ folderContoh: path.join(tmp, 'contoh'), folderLejar: path.join(tmp, 'lejar'), failKelulusan: path.join(tmp, 'kelulusan', 'kelulusan.json'), jam: () => KINI });
    k.web = { ...k.web, papan: { ...k.web.papan, video_url: url } };
    app = binaApp(k);
    for (const laluan of ['/', '/ms']) {
      const r = await app.inject(laluan);
      expect(r.body).toContain(`<video playsinline preload="none"`);
      // WebKit's native control bar injects a <style> that style-src 'self' refuses, so the page draws its own button.
      expect(r.body).not.toMatch(/<video[^>]*\scontrols/);
      expect(r.body).toContain(`class="filem-main" href="${url}" data-filem-main`);
      expect(r.body).toContain(`src="${url}"`);
      expect(r.body).toContain('href="#filem" data-video');
      expect(r.headers['content-security-policy']).toContain("media-src 'self' https://cdn.jsdelivr.net");
    }
    expect((await app.inject('/brand/video-poster.jpg')).statusCode).toBe(200);
  });

  it('has one filled call to action in the hero, and it starts a try-it run', async () => {
    for (const [laluan, sasaran] of [['/', '/cuba'], ['/ms', '/ms/cuba']] as const) {
      const html = (await app.inject(laluan)).body;
      const wira = html.slice(html.indexOf('class="hero"'), html.indexOf('class="stage"'));
      expect(wira.match(/class="btn /g)?.length, laluan).toBe(1);
      expect(wira).toContain(`class="btn utama" href="${sasaran}"`);
      expect(wira).toContain('href="#lejar"');
    }
  });

  it('rejects a video URL that is not https', () => {
    const w = loadWeb();
    expect(() => checkWeb({ ...w, papan: { ...w.papan, video_url: 'http://x' } })).toThrow(/video_url/);
  });
});
