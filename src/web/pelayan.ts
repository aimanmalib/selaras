// The web app: dashboard at "/" (English) and "/ms" (Malay), and the demo shop "Warung Contoh" under /contoh (PRD 5.2, 5.6).
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { Eta } from 'eta';
import path from 'node:path';
import { REPO_ROOT, loadBajet, loadModel, loadRantaian, loadSumber, type Bajet } from '../config.js';
import { format, loadMessages, type Lang, type Messages } from '../i18n.js';
import { muatAset, urlAset, type Aset } from './aset.js';
import { daftarContoh } from './contoh.js';
import { StorContoh } from './contoh-stor.js';
import { HadKadar } from './had.js';
import { ipPelawat, senaraiBlok, type Pengenal } from './ip.js';
import { loadTetapanAwal, loadWeb, type WebConfig } from './web-config.js';
import { StorKelulusan } from '../ejen/kelulusan.js';
import { laluanKeadaan, loadSaluran, type Saluran } from '../ejen/saluran-config.js';
import { daftarPapan, halaman, jalurBukti, larianUtama } from './papan.js';
import { tambah } from '../lejar/lejar.js';
import { loadIdentiti } from '../identiti/identiti-config.js';
import { buatPengesah, daftarGerbangManusia, type GerbangDeps, type Pengesah, type SemakLaman } from '../identiti/gerbang-manusia.js';
import { StorKuota } from '../identiti/kuota.js';
import { binaCuba, daftarCuba, type KonteksCuba, type PilihanCuba } from './cuba.js';

export interface Konteks {
  web: WebConfig;
  bajet: Bajet;
  /** Sample amounts for the home-page ledger, read from config/sumber.json and config/rantaian.json (not results). */
  contoh: ContohLejar;
  mesej: Record<Lang, Messages>;
  eta: Eta;
  aset: Map<string, Aset>;
  stor: StorContoh;
  hadMasuk: HadKadar;
  pengenal: Pengenal;
  root: string;
  /** The ledger folder (read-only in the container). */
  folderLejar: string;
  kelulusan: StorKelulusan;
  saluran: Saluran;
  jam: () => number;
  /** POST /api/agen/semak (Self Agent ID gate); folder of its ledger lines is folderLejar. */
  agen: Omit<GerbangDeps, 'mesej' | 'tulisLejar' | 'kini'>;
  /** The try-it run on /cuba (config/cuba.json). */
  cuba: KonteksCuba;
  /** Daily cap on model calls (config/model.json), quoted in the home-page FAQ. */
  modelSehari: number;
}

export interface ContohLejar {
  /** Price cap of the routine Instagram read. */
  baca: number;
  /** Price cap of the route kept above the card rule to show a refusal. */
  dalam: number;
  rantai: string;
  rantai_id: number;
}

/** The ledger sample on "/" shows the configured price caps, so the page never states a number the config does not hold. */
export function contohLejar(root = REPO_ROOT): ContohLejar {
  const s = loadSumber(root).sumber;
  const r = loadRantaian(root);
  const biasa = s.filter((x) => x.peranan === undefined);
  const had = s.find((x) => x.peranan === 'ujian-had');
  if (biasa.length === 0 || !had) throw new Error('config/sumber.json needs a routine source and an ujian-had source');
  return { baca: Math.max(...biasa.map((x) => x.harga_maks)), dalam: had.harga_maks, rantai: r.nama.split(' ')[0] ?? r.nama, rantai_id: r.rantai_id };
}

export interface PilihanApp {
  root?: string;
  /** Folder for state/ (default: <root>/<web.contoh.folder>). */
  folderContoh?: string;
  folderLejar?: string;
  failKelulusan?: string;
  jam?: () => number;
  /** Test seams for the Self Agent ID gate; production builds the SDK verifier from config/identiti.json. */
  pengesah?: Pengesah | null;
  semakAgen?: SemakLaman | null;
  failKuota?: string;
  identitiHidup?: boolean;
  /** Test seams for /cuba: the vault driver, a paid read, config overrides. */
  cuba?: PilihanCuba;
}

const CSP_ASAS = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'none'",
];

/** The page policy; a direct video file in config/web.json adds its origin as the only extra media source. */
export function cspUntuk(videoUrl: string): string {
  const media = videoFail(videoUrl) ? `media-src 'self' ${new URL(videoUrl).origin}` : "media-src 'self'";
  return [...CSP_ASAS, media].join('; ');
}

/** True when the configured video is a file a <video> element can play (not a YouTube page). */
export function videoFail(url: string): boolean {
  return /^https:\/\/[^?#]+\.(mp4|webm)(\?|#|$)/i.test(url);
}

export function ipDari(k: Konteks, req: FastifyRequest): string {
  const h = req.headers;
  const satu = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v.join(',') : v);
  return ipPelawat(k.pengenal, req.socket.remoteAddress ?? '', satu(h['x-forwarded-for']), satu(h['cf-connecting-ip']));
}

/** Renders a template with the shared helpers every page needs. */
export function paparkan(k: Konteks, reply: FastifyReply, nama: string, lang: Lang, data: Record<string, unknown>): FastifyReply {
  const m = k.mesej[lang];
  const t = (kunci: string): string => {
    const v = m[kunci];
    if (v === undefined) throw new Error(`unknown text key: ${kunci}`);
    return v;
  };
  const tf = (kunci: string, nilai: Record<string, string>): string => format(t(kunci), nilai);
  const html = k.eta.render(`./${nama}`, { ...data, lang, t, tf, aset: (f: string) => urlAset(k.aset, f), asal: k.web.asal_awam });
  return reply.type('text/html; charset=utf-8').header('cache-control', 'no-store, no-transform').send(html);
}

export function bacaKuki(req: FastifyRequest, nama: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const bahagian of raw.split(';')) {
    const i = bahagian.indexOf('=');
    if (i > 0 && bahagian.slice(0, i).trim() === nama) return decodeURIComponent(bahagian.slice(i + 1).trim());
  }
  return undefined;
}

function robots(web: WebConfig): string {
  const baris = ['User-agent: *', ...web.larang_robot.map((p) => `Disallow: ${p}`), ''];
  for (const bot of web.bot_pratonton) baris.push(`User-agent: ${bot}`, 'Allow: /', '');
  return baris.join('\n');
}

export function binaKonteks(p: PilihanApp = {}): Konteks {
  const root = p.root ?? REPO_ROOT;
  const web = loadWeb(root);
  const jam = p.jam ?? Date.now;
  const folder = p.folderContoh ?? path.join(root, web.contoh.folder);
  const bajet = loadBajet(root);
  const saluran = loadSaluran(root);
  const asal = loadIdentiti(root);
  const identiti = p.identitiHidup === undefined ? asal : { ...asal, hidup: p.identitiHidup };
  const asas: Omit<Konteks, 'cuba'> = {
    agen: {
      identiti,
      pengesah: p.pengesah !== undefined ? p.pengesah : identiti.hidup ? buatPengesah(identiti) : null,
      // The paid check is wired when the mainnet payment path exists (PS3); until then a verified agent gets 503, nothing is paid.
      semak: p.semakAgen ?? null,
      kuota: new StorKuota(p.failKuota ?? path.join(root, identiti.fail_kuota), identiti.kuota_sehari_per_manusia),
    },
    root,
    folderLejar: p.folderLejar ?? path.join(root, bajet.lejar.folder),
    kelulusan: new StorKelulusan(p.failKelulusan ?? laluanKeadaan(saluran, 'kelulusan', root)),
    saluran,
    modelSehari: loadModel(root).panggilan_maks_sehari,
    jam,
    web,
    bajet,
    contoh: contohLejar(root),
    mesej: { en: loadMessages('en', root), ms: loadMessages('ms', root) },
    eta: new Eta({ views: path.join(root, 'src', 'web', 'paparan'), autoEscape: true, cache: true }),
    aset: muatAset(path.join(root, 'public')),
    stor: new StorContoh(folder, loadTetapanAwal(root), web.contoh.sesi_jam * 3_600_000, jam),
    hadMasuk: new HadKadar(web.contoh.had_log_masuk.cubaan, web.contoh.had_log_masuk.minit * 60_000, jam),
    pengenal: { dipercayai: senaraiBlok(web.proksi_dipercayai), cloudflare: senaraiBlok(web.cloudflare_ip) },
  };
  return { ...asas, cuba: binaCuba(asas, p.cuba, root) };
}

export function binaApp(k: Konteks): FastifyInstance {
  const app = Fastify({ logger: false, bodyLimit: 16_384, trustProxy: false });

  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, body, done) => {
    done(null, Object.fromEntries(new URLSearchParams(body as string)));
  });

  const csp = cspUntuk(k.web.papan.video_url);
  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('content-security-policy', csp);
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'strict-origin-when-cross-origin');
    return payload;
  });

  const utama = (lang: Lang) => async (_req: FastifyRequest, reply: FastifyReply) =>
    paparkan(k, reply, 'utama', lang, {
      bajet: k.bajet, contoh: k.contoh, kedai: k.stor.tetapan(), ...halaman(lang, ''), p: lang === 'en' ? '' : '/ms',
      jalur: jalurBukti(k), larian: larianUtama(k), video: k.web.papan.video_url, videoFail: videoFail(k.web.papan.video_url), kelulusanJam: k.saluran.kelulusan.tamat_jam, modelSehari: k.modelSehari,
      cubaPalsu: k.cuba.cfg.pemandu === 'palsu',
    });
  app.get('/', utama('en'));
  app.get('/ms', utama('ms'));

  app.get('/robots.txt', async (_req, reply) => reply.type('text/plain; charset=utf-8').send(robots(k.web)));
  app.get('/healthz', async () => ({ ok: true }));

  app.get('/*', async (req, reply) => {
    const laluan = (req.params as { '*': string })['*'];
    const a = k.aset.get('/' + laluan);
    if (!a) return reply.code(404).type('text/plain; charset=utf-8').send('Not found');
    const versi = (req.query as Record<string, string>).v;
    reply.header('cache-control', versi === a.versi ? 'public, max-age=31536000, immutable' : 'no-cache');
    return reply.type(a.jenis).send(a.isi);
  });

  daftarPapan(app, k);
  daftarContoh(app, k);
  daftarCuba(app, k);
  daftarGerbangManusia(app, { ...k.agen, mesej: k.mesej, tulisLejar: (b) => tambah(k.folderLejar, b), kini: () => new Date(k.jam()) });
  return app;
}
