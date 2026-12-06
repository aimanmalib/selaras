// Dashboard routes (PRD 5.6 with R8): /lejar, /kerja/<id>, /bukti (spending rules included), /agent.json (/cuba is in cuba.ts) and the
// owner's approval page /lulus/<token>. English at the bare path, Malay under /ms.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { loadKad, loadRantaian } from '../config.js';
import { cariKelulusan, putuskan, RalatKelulusan, type RekodKelulusan } from '../ejen/kelulusan.js';
import { isLang, type Lang } from '../i18n.js';
import { kadEjen } from '../rantaian/identiti.js';
import {
  barisKerja, barisUtama, bacaTapisan, hariLejar, kunciKod, lejarAwam, loadBukti, pautanHash, RANGKAIAN_TAPIS, ringkasan, statusBukti, tapisLejar, urlBukti,
  type BarisBukti, type StatusBukti,
} from './papan-data.js';
import type { Baris } from '../lejar/lejar.js';
import { paparkan, type Konteks } from './pelayan.js';
import { JENIS_BARIS } from '../lejar/lejar.js';

/** Paths for one page in both languages, for canonical and hreflang links. */
export function halaman(lang: Lang, rel: string): { laluan: string; laluanEn: string; laluanMs: string } {
  const en = rel === '' ? '/' : rel;
  const ms = rel === '' ? '/ms' : `/ms${rel}`;
  return { laluan: lang === 'en' ? en : ms, laluanEn: en, laluanMs: ms };
}

const awalan = (lang: Lang): string => (lang === 'en' ? '' : '/ms');

function bahasaLulus(req: FastifyRequest): Lang {
  const q = (req.query as Record<string, unknown>).lang;
  return typeof q === 'string' && isLang(q) ? q : 'ms';
}

/** Proof rows with their status, from the same evidence rules as /bukti; sample ledger rows never count as evidence. */
export function barisBukti(k: Konteks): { baris: (BarisBukti & { status: StatusBukti; url: string | null })[]; sebenar: Baris[] } {
  const bukti = loadBukti(k.root);
  const kod = loadRantaian(k.root).kod_atribusi;
  const l = lejarAwam(k.folderLejar, k.web, k.root);
  const sebenar = l.contoh ? [] : l.baris;
  return { baris: bukti.baris.map((r) => ({ ...r, status: statusBukti(r, sebenar, kod, k.root), url: urlBukti(r.pautan, bukti.repo) })), sebenar };
}

/** The home-page proof strip: the track rows (T1–T6) only, each pointing at its row on /bukti. */
export function jalurBukti(k: Konteks): { id: string; status: StatusBukti }[] {
  return barisBukti(k).baris.filter((r) => r.kumpulan === 'trek').map((r) => ({ id: r.id, status: r.status }));
}

/**
 * The home-page "one run" table: real mainnet lines with their explorer links, whether Agent Vault has refused yet, and the amount of
 * its latest refusal (the hero's "Limit" stamp shows that amount, never a price that was paid — JD3).
 */
export function larianUtama(k: Konteks): { baris: (Baris & { url: string | null })[]; adaHad: boolean; hadHarga: string | null } {
  const l = lejarAwam(k.folderLejar, k.web, k.root);
  const benar = l.contoh ? [] : l.baris;
  const baris = barisUtama(l, k.web.papan.utama.jenis, k.web.papan.utama.maks).map((b) => ({ ...b, url: pautanHash(b, k.web) }));
  const tolak = benar.filter((b) => b.jenis === 'ditolak-had' && b.sandbox !== true).sort((a, b) => b.masa.localeCompare(a.masa))[0];
  const hadHarga = tolak && (typeof tolak.harga === 'number' || typeof tolak.harga === 'string') ? String(tolak.harga) : null;
  return { baris, adaHad: ringkasan(benar).had > 0, hadHarga };
}

export function daftarPapan(app: FastifyInstance, k: Konteks): void {
  const kad = loadKad(k.root);
  const lejar = () => lejarAwam(k.folderLejar, k.web, k.root);

  for (const lang of ['en', 'ms'] as const) {
    const p = awalan(lang);

    app.get(`${p}/lejar`, async (req, reply) => {
      const l = lejar();
      const tapisan = { rangkaian: k.web.papan.rangkaian_lalai, ...bacaTapisan(req.query as Record<string, unknown>) };
      const baris = tapisLejar(l.baris, tapisan, k.web.papan.baris_maks);
      const lainTiada = !tapisan.jenis && !tapisan.laman && !tapisan.hari;
      return paparkan(k, reply, 'lejar', lang, {
        ...halaman(lang, '/lejar'), contoh: l.contoh, baris, tapisan, jumlah: ringkasan(l.baris),
        kosongMainnet: baris.length === 0 && tapisan.rangkaian === 'mainnet' && lainTiada,
        kod: (kod: unknown) => kunciKod(kod, (kunci) => kunci in k.mesej[lang]),
        rangkaianSemua: RANGKAIAN_TAPIS, jenisSemua: JENIS_BARIS, lamanSemua: [...new Set(l.baris.map((b) => b.laman))], hariSemua: hariLejar(l.baris),
        hash: (b: Parameters<typeof pautanHash>[0]) => pautanHash(b, k.web), p,
      });
    });

    app.get(`${p}/kerja/:id`, async (req, reply) => {
      const id = (req.params as { id: string }).id;
      const l = lejar();
      const baris = /^[A-Za-z0-9_-]{1,80}$/.test(id) ? barisKerja(l.baris, id) : [];
      if (baris.length === 0) return paparkan(k, reply.code(404), 'tiada', lang, { ...halaman(lang, `/kerja/${id}`), p });
      const lulus = k.kelulusan.semua().find((r) => r.kerja.id === id);
      return paparkan(k, reply, 'kerja', lang, {
        ...halaman(lang, `/kerja/${id}`), id, baris, contoh: l.contoh, p,
        lulus: lulus ? { status: lulus.status, dicipta: lulus.dicipta, sumber: lulus.kerja.sumber, laman: lulus.kerja.laman, slot: lulus.kerja.slot } : null,
        hash: (b: Parameters<typeof pautanHash>[0]) => pautanHash(b, k.web),
      });
    });

    app.get(`${p}/bukti`, async (_req, reply) => {
      const { baris, sebenar } = barisBukti(k);
      // Refusals, and payments Agent Vault held during a rule test (decision 0028), newest first, each with its proof file.
      const ditahan = (b: Baris): boolean => b.jenis === 'menunggu-pemilik' && b.ujian_had === true && b.sandbox === false;
      const repo = loadBukti(k.root).repo;
      const ditolak = sebenar
        .filter((b) => b.jenis === 'ditolak-had' || b.jenis === 'ditolak-bajet' || ditahan(b))
        .sort((a, b) => b.masa.localeCompare(a.masa))
        .slice(0, k.web.papan.baris_maks)
        .map((b) => ({ ...b, url_rekod: typeof b.rekod === 'string' && /^docs\/proof\/had\/[\w.-]+\.json$/.test(b.rekod) ? `${repo}/blob/main/${b.rekod}` : null }));
      return paparkan(k, reply, 'bukti', lang, { ...halaman(lang, '/bukti'), baris, ditolak, bajet: k.bajet, p });
    });

  }

  app.get('/lejar.json', async (req, reply) => {
    const l = lejar();
    const baris = tapisLejar(l.baris, bacaTapisan(req.query as Record<string, unknown>), k.web.papan.baris_maks);
    return reply.header('cache-control', 'no-store').send({ contoh: l.contoh, baris });
  });

  app.get('/agent.json', async (_req, reply) => reply.header('cache-control', 'no-cache').send(kadEjen(kad, loadRantaian(k.root))));

  const tolakIndeks = (reply: FastifyReply): FastifyReply => reply.header('x-robots-tag', 'noindex, nofollow').header('referrer-policy', 'no-referrer');

  app.get('/lulus/:token', async (req, reply) => {
    const lang = bahasaLulus(req);
    const token = (req.params as { token: string }).token;
    let rekod: RekodKelulusan;
    try {
      rekod = cariKelulusan(k.kelulusan, token, new Date(k.jam()));
    } catch (e) {
      if (!(e instanceof RalatKelulusan)) throw e;
      return paparkan(k, tolakIndeks(reply.code(e.kod === 'tiada' ? 404 : 410)), 'lulus', lang, { laluan: '/lulus/', noindex: true, ralat: e.kod });
    }
    return paparkan(k, tolakIndeks(reply), 'lulus', lang, { laluan: '/lulus/', noindex: true, rekod, token, panjang: k.saluran.kelulusan.panjang_maks });
  });

  app.post('/lulus/:token', async (req, reply) => {
    const lang = bahasaLulus(req);
    const token = (req.params as { token: string }).token;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const lulus = b.keputusan === 'lulus';
    const suntingan = typeof b.ms === 'string' && typeof b.en === 'string' ? { ms: b.ms, en: b.en } : undefined;
    try {
      const kerja = putuskan(k.kelulusan, token, lulus, new Date(k.jam()), k.saluran.kelulusan.panjang_maks, lulus ? suntingan : undefined);
      return paparkan(k, tolakIndeks(reply), 'lulus', lang, { laluan: '/lulus/', noindex: true, selesai: lulus ? 'lulus' : 'ditolak', kerja });
    } catch (e) {
      if (!(e instanceof RalatKelulusan)) throw e;
      const kod = e.kod === 'tiada' ? 404 : e.kod === 'sudah_diguna' || e.kod === 'luput' ? 410 : 400;
      return paparkan(k, tolakIndeks(reply.code(kod)), 'lulus', lang, { laluan: '/lulus/', noindex: true, ralat: e.kod });
    }
  });
}
