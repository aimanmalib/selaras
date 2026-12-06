import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { binaApp, binaKonteks, contohLejar, type Konteks } from '../src/web/pelayan.js';
import { loadSumber } from '../src/config.js';
import { bacaBorang, RalatBorang } from '../src/web/contoh-stor.js';
import { loadMessages } from '../src/i18n.js';

const EMEL = 'owner@example.test';
const KATA = 'a-test-password-not-real';

let folder: string;
let k: Konteks;
let app: FastifyInstance;

beforeEach(async () => {
  folder = mkdtempSync(path.join(tmpdir(), 'selaras-web-'));
  k = binaKonteks({ folderContoh: folder, folderLejar: path.join(folder, 'lejar') });
  await k.stor.tetapkanAkaun(EMEL, KATA);
  app = binaApp(k);
});

afterEach(async () => {
  await app.close();
  rmSync(folder, { recursive: true, force: true });
});

function borang(d: Record<string, string>): { payload: string; headers: Record<string, string> } {
  return { payload: new URLSearchParams(d).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } };
}

async function masuk(ip = '203.0.113.9'): Promise<string> {
  const r = await app.inject({ method: 'POST', url: '/contoh/admin/login', remoteAddress: ip, ...borang({ email: EMEL, password: KATA }) });
  expect(r.statusCode).toBe(303);
  const c = String(r.headers['set-cookie']);
  expect(c).toMatch(/HttpOnly/);
  expect(c).toMatch(/Secure/);
  expect(c).toMatch(/SameSite=Lax/);
  return c.split(';')[0] ?? '';
}

describe('dashboard', () => {
  it('serves English at / and Malay at /ms with a visible language switch', async () => {
    const en = await app.inject('/');
    const ms = await app.inject('/ms');
    expect(en.statusCode).toBe(200);
    expect(en.body).toContain('<html lang="en">');
    expect(en.body).toContain(loadMessages('en')['home.vault_line']);
    expect(en.body).toContain('href="/ms"');
    expect(ms.body).toContain('<html lang="ms">');
    expect(ms.body).toContain(loadMessages('ms')['home.vault_line']);
    expect(en.headers['content-security-policy']).toContain("script-src 'self'");
  });

  it('shows the card limits from config/bajet.json', async () => {
    const r = await app.inject('/');
    expect(r.body).toContain(`${k.bajet.had_kad_agent_vault.per_bayaran} USD₮`);
  });

  it('draws the ledger sample from config and the canvas labels from the page language', async () => {
    const s = loadSumber().sumber;
    expect(contohLejar().dalam).toBe(s.find((x) => x.peranan === 'ujian-had')?.harga_maks);
    k.contoh = { baca: 0.0042, dalam: 0.0099, rantai: 'Testnet', rantai_id: 7 };
    const en = (await app.inject('/')).body;
    // The run table reads the ledger now (decision 0027); the sample amounts only feed the hero animation.
    expect(en).not.toContain('<td class="n mono">0.0099</td>');
    const kanvas = (body: string) => {
      const m = /data-lejar="([^"]*)"/.exec(body);
      expect(m).not.toBeNull();
      return JSON.parse((m?.[1] ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')) as {
        tajuk: string; had: string; baris: [string, string, string, number][];
      };
    };
    const ms = loadMessages('ms');
    const cms = kanvas((await app.inject('/ms')).body);
    expect(cms.tajuk).toBe(ms['home.cv_title']);
    expect(cms.had).toBe(ms['home.cv_limit']);
    // No Agent Vault refusal in this ledger, so the animation has no "limit" row (decision 0027).
    expect(cms.baris.map((b) => b[2]).filter(Boolean)).toEqual(['0.0042', '0.0042']);
    expect(cms.baris.some((b) => b[3] === 0)).toBe(false);
    expect(cms.baris.at(-1)?.[1]).toBe('testnet 7');
    expect(kanvas(en).had).toBe(loadMessages('en')['home.cv_limit']);
  });

  it('serves hashed assets and 404 for anything else', async () => {
    const a = k.aset.get('/app.css');
    const ok = await app.inject(`/app.css?v=${a?.versi}`);
    expect(ok.headers['cache-control']).toContain('immutable');
    expect((await app.inject('/../package.json')).statusCode).toBe(404);
    expect((await app.inject('/tiada.css')).statusCode).toBe(404);
  });

  it('gives link previews an absolute, served 1200 x 630 image with alt text in the page language', async () => {
    for (const [laluan, lang] of [['/', 'en'], ['/ms', 'ms']] as const) {
      const html = (await app.inject(laluan)).body;
      const src = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? '';
      expect(src.startsWith(`${k.web.asal_awam}/og.png?v=`)).toBe(true);
      expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
      expect(html).toContain(`<meta property="og:image:alt" content="${loadMessages(lang)['home.og_alt']}">`);
      const img = await app.inject(src.slice(k.web.asal_awam.length));
      expect(img.statusCode).toBe(200);
      expect(img.headers['content-type']).toBe('image/png');
      const png = img.rawPayload;
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    }
  });

  it('robots.txt keeps /lulus/ and the admin out and lets preview bots in', async () => {
    const r = await app.inject('/robots.txt');
    expect(r.body).toContain('Disallow: /lulus/');
    expect(r.body).toContain('Disallow: /contoh/admin');
    for (const bot of k.web.bot_pratonton) expect(r.body).toContain(`User-agent: ${bot}\nAllow: /`);
  });
});

describe('demo shop', () => {
  it('admin needs a session', async () => {
    const r = await app.inject('/contoh/admin');
    expect(r.statusCode).toBe(303);
    expect(r.headers.location).toBe('/contoh/admin/login');
  });

  it('rejects a wrong password with 401', async () => {
    const r = await app.inject({ method: 'POST', url: '/contoh/admin/login', ...borang({ email: EMEL, password: 'nope' }) });
    expect(r.statusCode).toBe(401);
  });

  it('signs in, saves a notice and the public API changes', async () => {
    const kuki = await masuk();
    const admin = await app.inject({ url: '/contoh/admin', headers: { cookie: kuki } });
    expect(admin.statusCode).toBe(200);
    for (const id of ['selaras-admin', 'tab-hours', 'field-notice-ms', 'field-notice-en', 'action-save']) expect(admin.body).toContain(`id="${id}"`);
    const s = await app.inject({
      method: 'POST',
      url: '/contoh/admin',
      ...borang({ notice_ms: 'Tutup Jumaat', notice_en: 'Closed Friday', closure_0_date: '2026-12-11', closure_0_ms: 'Majlis', closure_0_en: 'Event' }),
      headers: { cookie: kuki, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(s.statusCode).toBe(303);
    expect(s.headers.location).toBe('/contoh/admin?saved=1');
    const ok = await app.inject({ url: '/contoh/admin?saved=1', headers: { cookie: kuki } });
    expect(ok.body).toContain('id="save-ok"');
    const api = (await app.inject('/contoh/api/tetapan')).json() as { notice: { ms: string; en: string }; closures: unknown[] };
    expect(api.notice).toEqual({ ms: 'Tutup Jumaat', en: 'Closed Friday' });
    expect(api.closures).toHaveLength(1);
  });

  it('escapes saved text on every page', async () => {
    const kuki = await masuk();
    await app.inject({
      method: 'POST',
      url: '/contoh/admin',
      ...borang({ notice_ms: '<script>x</script>', notice_en: '"><img src=x>' }),
      headers: { cookie: kuki, 'content-type': 'application/x-www-form-urlencoded' },
    });
    for (const url of ['/contoh', '/contoh?lang=ms', '/', '/ms']) {
      const r = await app.inject(url);
      expect(r.body).not.toContain('<script>x');
      expect(r.body).not.toContain('<img src=x>');
    }
  });

  it('refuses a field over the limit and keeps the old value', async () => {
    const kuki = await masuk();
    const panjang = 'x'.repeat(k.web.contoh.panjang_maks + 1);
    const r = await app.inject({
      method: 'POST',
      url: '/contoh/admin',
      ...borang({ notice_ms: panjang, notice_en: 'ok' }),
      headers: { cookie: kuki, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(r.statusCode).toBe(400);
    expect(r.body).toContain('role="alert"');
    expect(((await app.inject('/contoh/api/tetapan')).json() as { notice: { en: string } }).notice.en).toBe('');
  });

  it('limits sign-in attempts per address, counting the right address', { timeout: 60_000 }, async () => {
    const maks = k.web.contoh.had_log_masuk.cubaan;
    const cuba = (ip: string, h: Record<string, string> = {}) =>
      app.inject({ method: 'POST', url: '/contoh/admin/login', remoteAddress: ip, ...borang({ email: EMEL, password: 'no' }), headers: { ...h, 'content-type': 'application/x-www-form-urlencoded' } });
    // A direct visitor cannot dodge the limit by typing cf-connecting-ip.
    for (let i = 0; i < maks; i++) expect((await cuba('198.51.100.7', { 'cf-connecting-ip': `192.0.2.${i}` })).statusCode).toBe(401);
    expect((await cuba('198.51.100.7', { 'cf-connecting-ip': '192.0.2.200' })).statusCode).toBe(429);
    // Through our proxy and a Cloudflare edge, each real visitor has their own allowance.
    const lewatCf = (v: string) => ({ 'x-forwarded-for': '162.158.1.1', 'cf-connecting-ip': v });
    for (let i = 0; i < maks; i++) expect((await cuba('172.18.0.2', lewatCf('192.0.2.50'))).statusCode).toBe(401);
    expect((await cuba('172.18.0.2', lewatCf('192.0.2.50'))).statusCode).toBe(429);
    expect((await cuba('172.18.0.2', lewatCf('192.0.2.51'))).statusCode).toBe(401);
  });

  it('does not count successful sign-ins: the vault signs in from one proxy address for every run', { timeout: 60_000 }, async () => {
    const maks = k.web.contoh.had_log_masuk.cubaan;
    for (let i = 0; i <= maks + 1; i++) expect(await masuk('198.51.100.40')).toContain('=');
    const salah = () =>
      app.inject({ method: 'POST', url: '/contoh/admin/login', remoteAddress: '198.51.100.40', ...borang({ email: EMEL, password: 'no' }) });
    for (let i = 0; i < maks; i++) expect((await salah()).statusCode).toBe(401);
    const r = await app.inject({ method: 'POST', url: '/contoh/admin/login', remoteAddress: '198.51.100.40', ...borang({ email: EMEL, password: KATA }) });
    expect(r.statusCode).toBe(429);
  });
});

describe('admin form reader', () => {
  it('drops empty closure rows, refuses bad dates and half-filled rows', () => {
    expect(bacaBorang({ notice_en: ' a ', notice_ms: 'b' }, 140, 3)).toEqual({ notice: { en: 'a', ms: 'b' }, closures: [] });
    expect(() => bacaBorang({ closure_0_date: '2026-02-30', closure_0_en: 'a', closure_0_ms: 'b' }, 140, 3)).toThrow(RalatBorang);
    expect(() => bacaBorang({ closure_1_date: '2026-02-03', closure_1_en: 'a' }, 140, 3)).toThrow(RalatBorang);
  });
});
