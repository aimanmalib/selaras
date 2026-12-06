// Demo shop routes (PRD 5.2 without temporary tenants, REDTEAM R8). The agent drives these pages only through the
// vault session; selectors match config/laman/contoh.json.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { isLang, type Lang } from '../i18n.js';
import { RalatBorang, bacaBorang, type Suntingan } from './contoh-stor.js';
import { bacaKuki, ipDari, paparkan, type Konteks } from './pelayan.js';

const KUKI = 'selaras_contoh';

function bahasa(req: FastifyRequest): Lang {
  const q = (req.query as Record<string, unknown>).lang;
  return typeof q === 'string' && isLang(q) ? q : 'en';
}

function akhiran(lang: Lang): string {
  return lang === 'en' ? '' : `?lang=${lang}`;
}

function kuki(nilai: string, umurSaat: number): string {
  return `${KUKI}=${encodeURIComponent(nilai)}; Path=/contoh; HttpOnly; Secure; SameSite=Lax; Max-Age=${umurSaat}`;
}

function badan(req: FastifyRequest): Record<string, unknown> {
  const b = req.body;
  return typeof b === 'object' && b !== null ? (b as Record<string, unknown>) : {};
}

export function daftarContoh(app: FastifyInstance, k: Konteks): void {
  const cutiMaks = k.web.contoh.cuti_maks;
  const panjang = k.web.contoh.panjang_maks;

  app.get('/contoh', async (req, reply) => {
    const lang = bahasa(req);
    return paparkan(k, reply, 'contoh', lang, { kedai: k.stor.tetapan(), tukar: lang === 'en' ? '/contoh?lang=ms' : '/contoh' });
  });

  app.get('/contoh/api/tetapan', async (_req, reply) => {
    const s = k.stor.tetapan();
    return reply
      .header('cache-control', 'no-store')
      .header('access-control-allow-origin', '*')
      .send({ nama: s.nama, notice: s.notice, closures: s.closures, dikemas: s.dikemas ?? null });
  });

  const halamanMasuk = (reply: FastifyReply, lang: Lang, kod: number, ralat: string | null) =>
    paparkan(k, reply.code(kod), 'contoh-masuk', lang, { ralat, tindakan: `/contoh/admin/login${akhiran(lang)}` });

  app.get('/contoh/admin/login', async (req, reply) => halamanMasuk(reply, bahasa(req), 200, null));

  app.post('/contoh/admin/login', async (req, reply) => {
    const lang = bahasa(req);
    const ip = ipDari(k, req);
    if (k.hadMasuk.tersekat(ip)) return halamanMasuk(reply, lang, 429, 'contoh.login.too_many');
    const b = badan(req);
    const token = await k.stor.masuk(String(b.email ?? ''), String(b.password ?? ''));
    if (!token) {
      k.hadMasuk.catat(ip);
      return halamanMasuk(reply, lang, 401, 'contoh.login.wrong');
    }
    return reply
      .header('set-cookie', kuki(token, k.web.contoh.sesi_jam * 3600))
      .redirect(`/contoh/admin${akhiran(lang)}`, 303);
  });

  app.post('/contoh/admin/logout', async (req, reply) => {
    k.stor.keluar(bacaKuki(req, KUKI));
    return reply.header('set-cookie', kuki('', 0)).redirect(`/contoh/admin/login${akhiran(bahasa(req))}`, 303);
  });

  const halamanAdmin = (reply: FastifyReply, lang: Lang, kod: number, borang: Suntingan, ralat: string | null, disimpan: boolean) => {
    const baris = Array.from({ length: cutiMaks }, (_, i) => borang.closures[i] ?? { tarikh: '', sebab: { en: '', ms: '' } });
    return paparkan(k, reply.code(kod), 'contoh-admin', lang, {
      kedai: k.stor.tetapan(),
      borang,
      baris,
      ralat,
      disimpan,
      panjang,
      tindakan: `/contoh/admin${akhiran(lang)}`,
      keluar: `/contoh/admin/logout${akhiran(lang)}`,
      tukar: lang === 'en' ? '/contoh/admin?lang=ms' : '/contoh/admin',
    });
  };

  app.get('/contoh/admin', async (req, reply) => {
    const lang = bahasa(req);
    if (!k.stor.sesiSah(bacaKuki(req, KUKI))) return reply.redirect(`/contoh/admin/login${akhiran(lang)}`, 303);
    const s = k.stor.tetapan();
    const disimpan = (req.query as Record<string, unknown>).saved === '1';
    return halamanAdmin(reply, lang, 200, { notice: s.notice, closures: s.closures }, null, disimpan);
  });

  app.post('/contoh/admin', async (req, reply) => {
    const lang = bahasa(req);
    if (!k.stor.sesiSah(bacaKuki(req, KUKI))) return reply.redirect(`/contoh/admin/login${akhiran(lang)}`, 303);
    try {
      k.stor.simpan(bacaBorang(badan(req), panjang, cutiMaks));
    } catch (e) {
      if (!(e instanceof RalatBorang)) throw e;
      const b = badan(req);
      const mentah = (v: unknown) => String(v ?? '').slice(0, panjang * 2);
      const closures = Array.from({ length: cutiMaks }, (_, i) => ({
        tarikh: mentah(b[`closure_${i}_date`]).slice(0, 10),
        sebab: { en: mentah(b[`closure_${i}_en`]), ms: mentah(b[`closure_${i}_ms`]) },
      }));
      return halamanAdmin(reply, lang, 400, { notice: { en: mentah(b.notice_en), ms: mentah(b.notice_ms) }, closures }, e.kunci, false);
    }
    const sep = akhiran(lang) === '' ? '?' : '&';
    return reply.redirect(`/contoh/admin${akhiran(lang)}${sep}saved=1`, 303);
  });
}
