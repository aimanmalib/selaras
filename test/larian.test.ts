// The run (PRD 5.1) over the fake vault: sample-site run, stop switch, crash between intent and done, a real-site
// proposal through approval, a failed outside check with one roll-back, and `undur`.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkLaman, loadLaman, loadPeti, type Laman } from '../src/config.js';
import { loadMessages } from '../src/i18n.js';
import { baris, type Baris } from '../src/lejar/lejar.js';
import { tulisSlot } from '../src/laman/pandu.js';
import type { PanduLaman } from '../src/laman/pandu-jenis.js';
import { bacaAwamSlot } from '../src/laman/payload3.js';
import { PayloadTiruan } from './fixtures/payload3-tiruan.js';
import { PetiPalsu } from '../src/peti/palsu.js';
import { buatPeti } from '../src/peti/sesi.js';
import { StorNiat, laksanaSekali, KOD_HENTI } from '../src/dasar/pintu.js';
import { StorKelulusan, putuskan } from '../src/ejen/kelulusan.js';
import { larian, undur, type Bergantung, type Teks } from '../src/ejen/larian.js';
import { loadSaluran } from '../src/ejen/saluran-config.js';
import type { Notis } from '../src/ejen/notis.js';
import type { Calon } from '../src/ekstrak/sahkan.js';

const jawapan = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/buy/instagram-posts-v1.json'), 'utf8')) as unknown;
const contoh = loadLaman('contoh');
const pandu = contoh.pandu as PanduLaman;
const folder: string[] = [];
afterEach(() => {
  for (const f of folder.splice(0)) rmSync(f, { recursive: true, force: true });
});

interface Pilihan {
  laman?: Laman;
  ekstrak?: Bergantung['ekstrak'];
  tulisRosak?: 'selepas-simpan' | 'tidak-kekal';
  /** Turn the owner's stop switch on at a point inside the run (after the paid read, or after the first save). */
  hentiSelepas?: 'baca' | 'tulis';
}

function sedia(p: Pilihan = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'selaras-larian-'));
  folder.push(dir);
  const palsu = new PetiPalsu({ pandu, kelayakan: { emel: 'ejen@contoh.test', kata_laluan: 'sintetik-bukan-rahsia' } });
  const peti = buatPeti(palsu, { tungguMs: loadPeti().tunggu_ms });
  const lejar: Baris[] = [];
  const notis: Notis[] = [];
  const resit: unknown[] = [];
  let bayaran = 0;
  let kini = new Date('2026-12-04T01:00:00Z');
  const laman = p.laman ?? contoh;
  const bacaAwam = async (): Promise<Teks> => {
    const n = palsu.tetapanAwam().notice ?? {};
    return { ms: n.ms ?? '', en: n.en ?? '' };
  };
  const d: Bergantung = {
    laman,
    saluran: loadSaluran(),
    zonWaktu: 'Asia/Kuala_Lumpur',
    tempohPosHari: 60,
    akaun: 'warung.contoh',
    mesej: { ms: loadMessages('ms'), en: loadMessages('en') },
    laluanHenti: path.join(dir, 'henti'),
    lejar: () => lejar,
    tulisLejar: (b) => lejar.push(b),
    notis: (n) => notis.push(n),
    kunciBayar: (n) => `baca-${laman.id}-posts-20261204-${n}`,
    baca: async (n) => {
      bayaran += 1;
      const b = baris('bayar', 'x', laman.id, { dompet: 'B', kunci_idempoten: `baca-${laman.id}-posts-20261204-${n}`, hash: '0xabc' }, kini);
      lejar.push(b);
      if (p.hentiSelepas === 'baca') writeFileSync(path.join(dir, 'henti'), '');
      return { baris: b, hasil: { jenis: 'bayar', dompet: 'B', hash: '0xabc', jumlah: '0.005', token: 'USDC', rangkaian: 'celo-sepolia', statusHttp: 200, jawapan } };
    },
    ...(p.ekstrak ? { ekstrak: p.ekstrak } : {}),
    bacaAwam,
    tulis: async (nilai) => {
      const h = await tulisSlot(peti, pandu, 'notice', nilai, 140);
      if (p.tulisRosak === 'selepas-simpan') return { ...h, ok: false, kod_ralat: 'request_timeout' };
      if (p.tulisRosak === 'tidak-kekal') delete palsu.tetapan.notice;
      if (p.hentiSelepas === 'tulis') writeFileSync(path.join(dir, 'henti'), '');
      return h;
    },
    resit: async (r) => {
      resit.push(r);
      return { hash: '0xresit', cincang: '0xcincang' };
    },
    arahan: [],
    notaDiproses: () => undefined,
    storKelulusan: new StorKelulusan(path.join(dir, 'kel.json')),
    storNiat: new StorNiat(path.join(dir, 'niat.json')),
    kini: () => kini,
  };
  const simpan = () => palsu.panggilan.filter((c) => c === `klik ${pandu.simpan}`).length;
  return { d, dir, palsu, lejar, notis, resit, simpan, bayaran: () => bayaran, maju: (ms: number) => (kini = new Date(kini.getTime() + ms)) };
}

const jenis = (l: Baris[]) => l.map((b) => b.jenis);

describe('sample-site run', () => {
  it('pays, builds the notice from the paid data, writes BM and EN and checks it from outside', async () => {
    const s = sedia();
    const h = await larian(s.d, 'r1');
    expect(h.rc).toBe(0);
    expect(jenis(s.lejar)).toEqual(['larian', 'bayar', 'pos', 'pos', 'cadangan', 'kelulusan', 'ubah', 'sah']);
    const awam = s.palsu.tetapanAwam().notice;
    expect(awam?.ms).toBe('Selaras menyemak @warung.contoh pada 09:00: pos terkini 1 Disember 2026.');
    expect(awam?.en).toBe('Selaras checked @warung.contoh at 09:00: latest post 1 December 2026.');
    expect(s.resit).toEqual([]);
    expect(s.notis).toEqual([expect.objectContaining({ tahap: 'info', pemilik: null })]);
    expect(JSON.stringify(s.lejar)).not.toContain('kenduri');
  });

  it('does nothing outside when the stop marker exists: no payment, no write, exit 5', async () => {
    const s = sedia();
    writeFileSync(s.d.laluanHenti, '');
    const h = await larian(s.d, 'r1');
    expect(h.rc).toBe(KOD_HENTI);
    expect(jenis(s.lejar)).toEqual(['ditahan']);
    expect(s.bayaran()).toBe(0);
    expect(s.simpan()).toBe(0);
  });
});

describe('intent and reconcile (K24)', () => {
  it('a crash between intent and done is reconciled from the outside, never sent twice', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'selaras-niat-'));
    folder.push(dir);
    const stor = new StorNiat(path.join(dir, 'niat.json'));
    let hantar = 0;
    let diLuar = false;
    const t = {
      pintu: 'selaras-ubah-laman',
      kunci: 'ubah-ujian-notice-abc',
      laluanHenti: path.join(dir, 'henti'),
      hantar: async () => {
        hantar += 1;
        diLuar = true;
        throw new Error('crash after the site saved');
      },
      sudahKeluar: async () => diLuar,
    };
    await expect(laksanaSekali(stor, t)).rejects.toThrow('crash');
    expect(stor.baca()[t.kunci]?.status).toBe('menghantar');
    expect(await laksanaSekali(stor, t)).toBe('selesai');
    expect(await laksanaSekali(stor, t)).toBe('selesai');
    expect(hantar).toBe(1);
  });

  it('an unknown outcome the outside does not confirm is held for checking, not resent', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'selaras-niat-'));
    folder.push(dir);
    const stor = new StorNiat(path.join(dir, 'niat.json'));
    stor.simpan({ k: { status: 'menghantar', pintu: 'selaras-bayar', masa: '2026-12-04T00:00:00Z' } });
    let hantar = 0;
    const st = await laksanaSekali(stor, { pintu: 'selaras-bayar', kunci: 'k', laluanHenti: path.join(dir, 'henti'), hantar: async () => void (hantar += 1), sudahKeluar: async () => false });
    expect(st).toBe('perlu-semakan');
    expect(hantar).toBe(0);
  });

  it('a run whose save timed out is settled by the next run without a second save', async () => {
    const s = sedia({ tulisRosak: 'selepas-simpan' });
    await larian(s.d, 'r1');
    expect(s.simpan()).toBe(1);
    expect(s.lejar.some((b) => b.jenis === 'ralat' && b.kod === 'request_timeout')).toBe(true);
    const sudah = s.palsu.tetapanAwam().notice;
    const n = Object.values(s.d.storNiat.baca());
    expect(n.some((x) => x.pintu === 'selaras-ubah-laman' && x.status === 'menghantar')).toBe(true);
    // Next run: same minute, so the same text; the open intent is settled from the public API first.
    const s2 = { ...s.d, tulis: async () => { throw new Error('must not write again'); } };
    await larian(s2, 'r2');
    expect(s.lejar.find((b) => b.kod === 'niat-didamaikan')?.niat).toEqual([expect.objectContaining({ status: 'selesai' })]);
    expect(s.palsu.tetapanAwam().notice).toEqual(sudah);
  });
});

describe('real site', () => {
  const sebenar: Laman = { ...contoh, id: 'ujian', nama: 'Kedai Ujian', jenis: 'payload3-global', panggil_model: true };
  const calon: Calon = { jenis: 'tutup', tarikh: '2026-12-07', sebab_ms: 'kenduri keluarga', sebab_en: 'family feast', petikan: 'tutup Isnin 7 Disember' };

  it('proposes from a checked candidate, waits for the owner, then writes, checks and sends a receipt', async () => {
    let dipanggil = 0;
    const s = sedia({ laman: sebenar, ekstrak: async () => (dipanggil += 1, [calon]) });
    await larian(s.d, 'r1');
    expect(dipanggil).toBe(1);
    expect(s.simpan()).toBe(0);
    const ajak = s.notis.at(-1);
    expect(ajak).toMatchObject({ tahap: 'warn', pemilik: 'suruh-hantar' });
    expect(ajak?.mesej.startsWith('⏰ ')).toBe(true);
    const token = /\/lulus\/([A-Za-z0-9_-]{43})$/.exec(ajak?.mesej ?? '')?.[1] ?? '';
    expect(JSON.stringify(s.lejar)).not.toContain(token);
    putuskan(s.d.storKelulusan, token, true, s.d.kini(), 120);
    s.maju(60_000);
    await larian(s.d, 'r2');
    expect(s.palsu.tetapanAwam().notice).toEqual({ ms: 'Tutup pada 7 Disember 2026: kenduri keluarga', en: 'Closed on 7 December 2026: family feast' });
    expect(s.resit).toHaveLength(1);
    expect(jenis(s.lejar)).toContain('resit');
    // Posts seen in run 1 are not sent to the model again.
    expect(dipanggil).toBe(1);
  });

  it('a candidate that fails the code check never becomes a proposal', async () => {
    const s = sedia({ laman: sebenar, ekstrak: async () => [{ ...calon, petikan: 'tutup sebulan' }] });
    await larian(s.d, 'r1');
    expect(jenis(s.lejar)).not.toContain('cadangan');
    expect(s.notis).toEqual([]);
  });
});

describe('outside check and roll-back (K6, K15)', () => {
  it('a value that does not show up is put back once and the owner is told', async () => {
    const s = sedia({ tulisRosak: 'tidak-kekal' });
    await larian(s.d, 'r1');
    expect(s.lejar.some((b) => b.jenis === 'ralat' && b.kod === 'gagal-sah')).toBe(true);
    expect(s.simpan()).toBe(2);
    expect(s.notis.at(-1)).toMatchObject({ tahap: 'warn', pemilik: 'suruh-hantar' });
    // The roll-back is a write like any other: it has its own intent on disk.
    expect(Object.values(s.d.storNiat.baca()).filter((n) => n.pintu === 'selaras-ubah-laman')).toHaveLength(2);
    expect(s.lejar.filter((b) => b.jenis === 'ubah').map((b) => b.undur)).toEqual([false, true]);
  });

  it('a roll-back whose save fails is not logged as a change, and the owner is not told the old text is back', async () => {
    const s = sedia({ tulisRosak: 'tidak-kekal' });
    let kali = 0;
    const asal = s.d.tulis;
    s.d.tulis = async (n) => ((kali += 1), kali === 1 ? asal(n) : { ...(await asal(n)), ok: false, kod_ralat: 'request_timeout' });
    await larian(s.d, 'r1');
    expect(s.lejar.filter((b) => b.jenis === 'ubah').map((b) => b.undur)).toEqual([false]);
    expect(s.lejar.some((b) => b.jenis === 'ralat' && b.kod === 'undur-gagal')).toBe(true);
    expect(s.notis.at(-1)?.mesej).toContain('tidak berjaya dipulihkan');
  });
});

describe('stop switch right before each outside action (K24)', () => {
  it('stop turned on during the paid read: no write, exit 5', async () => {
    const s = sedia({ hentiSelepas: 'baca' });
    const h = await larian(s.d, 'r1');
    expect(s.bayaran()).toBe(1);
    expect(h.rc).toBe(KOD_HENTI);
    expect(s.simpan()).toBe(0);
    expect(jenis(s.lejar).at(-1)).toBe('ditahan');
  });

  it('stop turned on after a save that failed its check: no roll-back write, exit 5, owner told', async () => {
    const s = sedia({ tulisRosak: 'tidak-kekal', hentiSelepas: 'tulis' });
    const h = await larian(s.d, 'r1');
    expect(h.rc).toBe(KOD_HENTI);
    expect(s.simpan()).toBe(1);
    expect(s.lejar.filter((b) => b.jenis === 'ubah')).toHaveLength(1);
    expect(s.lejar.some((b) => b.jenis === 'ralat' && b.kod === 'undur-ditahan')).toBe(true);
    expect(s.notis.at(-1)?.mesej).toContain('tidak berjaya dipulihkan');
  });

  it('a save that may have gone through is not reported as "nothing changed"', async () => {
    const s = sedia({ tulisRosak: 'selepas-simpan' });
    await larian(s.d, 'r1');
    const m = s.notis.at(-1)?.mesej ?? '';
    expect(m).not.toContain('Tiada apa diubah');
    expect(m).toContain('mungkin sudah atau belum');
  });

  it('`undur` puts back the value a job replaced', async () => {
    const s = sedia();
    await larian(s.d, 'r1');
    s.maju(60_000);
    await larian(s.d, 'r2');
    const kedua = s.lejar.filter((b) => b.jenis === 'ubah').at(-1);
    const h = await undur(s.d, String(kedua?.kerja), 'u1');
    expect(h.rc).toBe(0);
    expect(s.palsu.tetapanAwam().notice).toEqual(kedua?.nilai_lama);
    expect(existsSync(s.d.laluanHenti)).toBe(false);
  });
});

describe('Payload global site: partial EN save caught and rolled back (P7-a, K6, K15)', () => {
  it('the EN check with fallback-locale=none fails, the old BM and EN go back in one roll-back, the owner is told', async () => {
    const mentah = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/laman/payload3-ujian.json'), 'utf8')) as unknown;
    const payload = checkLaman(mentah, 'payload3-ujian.json');
    const pp = payload.pandu as PanduLaman;
    const calon: Calon = { jenis: 'tutup', tarikh: '2026-12-07', sebab_ms: 'kenduri keluarga', sebab_en: 'family feast', petikan: 'tutup Isnin 7 Disember' };
    const s = sedia({ laman: payload, ekstrak: async () => [calon] });
    const lama = { ms: { notice: 'Notis lama' }, en: { notice: 'Old notice' } };
    const t = new PayloadTiruan({ pandu: pp, lalai: 'ms', awal: lama, kelayakan: { emel: 'ejen@kedai.test', kata_laluan: 'sintetik-bukan-rahsia' }, isiHilangSekali: true });
    const peti = buatPeti(t, { tungguMs: loadPeti().tunggu_ms });
    s.d.bacaAwam = async () => (await bacaAwamSlot(pp, 'notice', async (u) => t.api(u))) as Teks;
    s.d.tulis = (nilai) => tulisSlot(peti, pp, 'notice', nilai, 120);
    await larian(s.d, 'r1');
    const token = /\/lulus\/([A-Za-z0-9_-]{43})$/.exec(s.notis.at(-1)?.mesej ?? '')?.[1] ?? '';
    putuskan(s.d.storKelulusan, token, true, s.d.kini(), 120);
    s.maju(60_000);
    await larian(s.d, 'r2');
    expect(s.lejar.find((b) => b.jenis === 'ralat' && b.kod === 'gagal-sah')).toMatchObject({ dibaca: { ms: 'Tutup pada 7 Disember 2026: kenduri keluarga', en: 'Old notice' } });
    expect(t.simpanan).toEqual(['ms', 'en', 'ms', 'en']);
    expect(t.dok).toEqual(lama);
    expect(s.lejar.filter((b) => b.jenis === 'ubah').map((b) => b.undur)).toEqual([false, true]);
    expect(jenis(s.lejar)).not.toContain('sah');
    expect(s.resit).toEqual([]);
    expect(s.notis.at(-1)).toMatchObject({ tahap: 'warn', pemilik: 'suruh-hantar' });
  });
});
