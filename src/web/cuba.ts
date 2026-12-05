// /cuba and /ms/cuba: the "Try it" page. POST starts a job and answers at once (202 JSON for the page script,
// 303 back to the page for a browser without scripts); GET /cuba/kerja/<id> is polled every tinjau_saat (R4 a).
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { loadLaman, loadPeti, loadSumber, REPO_ROOT } from '../config.js';
import { loadCuba, type CubaConfig } from '../cuba/cuba-config.js';
import { jalankanCuba, StorCuba, type DepsCuba, type KerjaCuba } from '../cuba/kerja.js';
import { pilihPemandu } from '../cuba/pemandu.js';
import { format, isLang, type Lang } from '../i18n.js';
import type { PanduLaman } from '../laman/pandu-jenis.js';
import { baca } from '../lejar/lejar.js';
import { HadKadar } from './had.js';
import { halaman } from './papan.js';
import { pautanHash } from './papan-data.js';
import { ipDari, paparkan, type Konteks } from './pelayan.js';

export interface KonteksCuba {
  cfg: CubaConfig;
  stor: StorCuba;
  deps: DepsCuba;
  had: HadKadar;
}

export type PilihanCuba = Partial<Pick<DepsCuba, 'pemandu' | 'bacaBerbayar'>> & { cfg?: Partial<CubaConfig> };

export function binaCuba(k: Omit<Konteks, 'cuba'>, p: PilihanCuba = {}, root = REPO_ROOT): KonteksCuba {
  const cfg = { ...loadCuba(root), ...p.cfg };
  const laman = loadLaman(cfg.laman, root);
  const peti = loadPeti(root);
  const sumber = loadSumber(root).sumber;
  const biasa = sumber.filter((s) => s.peranan !== 'ujian-had');
  const dalam = sumber.find((s) => s.peranan === 'ujian-had');
  const slot = laman.slot[cfg.slot];
  if (!slot || !dalam || biasa.length === 0) throw new Error(`config/cuba.json: site ${cfg.laman} needs slot ${cfg.slot}, and sumber.json a routine and an ujian-had source`);
  const deps: DepsCuba = {
    cfg,
    bajet: k.bajet,
    harga: { baca: Math.max(...biasa.map((s) => s.harga_maks)), dalam: dalam.harga_maks },
    panjangMaks: slot.panjang_maks,
    cubaSemulaSaat: peti.cuba_semula_saat,
    mesej: k.mesej,
    bacaLejar: () => baca(k.folderLejar),
    pautanHash: (b) => pautanHash(b, k.web),
    pemandu: p.pemandu ?? pilihPemandu(cfg.pemandu, laman.pandu as PanduLaman, peti.tunggu_ms),
    bacaBerbayar: p.bacaBerbayar ?? null,
    jam: k.jam,
  };
  return { cfg, deps, stor: new StorCuba(cfg, k.jam), had: new HadKadar(cfg.had_kadar.cubaan, cfg.had_kadar.minit * 60_000, k.jam) };
}

/** The job as the page shows it, in one language. Text only; the page script sets it with textContent. */
export function kerjaAwam(k: Konteks, kerja: KerjaCuba, lang: Lang) {
  const m = k.mesej[lang];
  return {
    id: kerja.id,
    status: kerja.status,
    pemandu: kerja.pemandu,
    mula: kerja.mula,
    tamat: kerja.tamat,
    notis: kerja.notis,
    langkah: kerja.langkah.map((l) => ({
      id: l.id,
      keadaan: l.keadaan,
      teks: l.kunci === null ? '' : format(m[l.kunci] ?? '', l.nilai),
      pautan: l.pautan,
    })),
  };
}

function bahasa(req: FastifyRequest): Lang {
  const q = (req.query as Record<string, unknown>).lang;
  return typeof q === 'string' && isLang(q) ? q : 'en';
}

const mahuJson = (req: FastifyRequest): boolean => (req.headers.accept ?? '').includes('application/json');

export function daftarCuba(app: FastifyInstance, k: Konteks): void {
  const c = k.cuba;
  for (const lang of ['en', 'ms'] as const) {
    const p = lang === 'en' ? '' : '/ms';
    app.get(`${p}/cuba`, async (req, reply) => {
      const id = (req.query as Record<string, unknown>).kerja;
      const kerja = typeof id === 'string' ? c.stor.get(id) : undefined;
      return paparkan(k, reply, 'cuba', lang, {
        ...halaman(lang, '/cuba'), p, pemandu: c.cfg.pemandu, tinjauMs: c.cfg.tinjau_saat * 1000,
        kerja: kerja ? kerjaAwam(k, kerja, lang) : null, segar: kerja?.status === 'jalan' ? c.cfg.tinjau_saat : 0,
        noindex: kerja !== undefined,
      });
    });

    app.post(`${p}/cuba`, async (req, reply) => {
      const json = mahuJson(req);
      const tolak = (kod: number, kunci: string) =>
        json ? reply.code(kod).header('cache-control', 'no-store').send({ ralat: k.mesej[lang][kunci] }) : reply.code(kod).type('text/plain; charset=utf-8').send(k.mesej[lang][kunci]);
      if (!c.had.cuba(ipDari(k, req))) return tolak(429, 'cuba.too_many');
      const kerja = c.stor.cipta(c.cfg.pemandu);
      if (kerja === null) return tolak(503, 'cuba.busy');
      void jalankanCuba(c.deps, c.stor, kerja);
      if (json) return reply.code(202).header('cache-control', 'no-store').send({ id: kerja.id, tinjau: `/cuba/kerja/${kerja.id}?lang=${lang}`, tinjau_ms: c.cfg.tinjau_saat * 1000 });
      return reply.code(303).header('location', `${p}/cuba?kerja=${kerja.id}`).send();
    });
  }

  app.get('/cuba/kerja/:id', async (req, reply) => {
    const kerja = c.stor.get((req.params as { id: string }).id);
    if (!kerja) return reply.code(404).header('cache-control', 'no-store').send({ ralat: 'not found' });
    return reply.header('cache-control', 'no-store').header('x-robots-tag', 'noindex').send(kerjaAwam(k, kerja, bahasa(req)));
  });
}
