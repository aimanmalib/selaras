// Pieces of the run pipeline: the code check on model output (BM/EN dates), the model call and its daily cap,
// approval tokens, owner notes, notices and the config file.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadModel } from '../src/config.js';
import { loadMessages } from '../src/i18n.js';
import { masalahCalon, teksNotis, hariIni, type Calon } from '../src/ekstrak/sahkan.js';
import { ekstrakCalon, KiraanPanggilan, RalatEkstrak, type Cipta } from '../src/ekstrak/model.js';
import { ciptaKelulusan, putuskan, cariKelulusan, StorKelulusan, RalatKelulusan, lulusBelumDilaksana } from '../src/ejen/kelulusan.js';
import { arahanDariNota } from '../src/ejen/nota.js';
import { notisTindakan, tulisNotis } from '../src/ejen/notis.js';
import { checkSaluran, loadSaluran } from '../src/ejen/saluran-config.js';

const folder: string[] = [];
const sementara = (): string => {
  const f = mkdtempSync(path.join(tmpdir(), 'selaras-ujian-'));
  folder.push(f);
  return f;
};
afterEach(() => {
  for (const f of folder.splice(0)) rmSync(f, { recursive: true, force: true });
});

const ms = loadMessages('ms');
const en = loadMessages('en');
const kini = new Date('2026-12-04T01:00:00Z');
const had = { hariDepanMaks: 60, sebabMaks: 60, zonWaktu: 'Asia/Kuala_Lumpur' };
const kapsyen = 'Warung Contoh tutup Isnin 7 Disember untuk kenduri keluarga. Buka semula Selasa.';
const calon: Calon = { jenis: 'tutup', tarikh: '2026-12-07', sebab_ms: 'kenduri keluarga', sebab_en: 'family feast', petikan: 'tutup Isnin 7 Disember' };

describe('candidate check (K8)', () => {
  it('accepts a quoted, near-future date and builds BM and EN text from the templates', () => {
    expect(masalahCalon(calon, kapsyen, kini, had)).toEqual([]);
    expect(teksNotis(calon, 'ms', ms)).toBe('Tutup pada 7 Disember 2026: kenduri keluarga');
    expect(teksNotis(calon, 'en', en)).toBe('Closed on 7 December 2026: family feast');
    expect(teksNotis({ ...calon, jenis: 'waktu-khas' }, 'en', en)).toMatch(/^Special hours on 7 December 2026/);
  });

  it('refuses a quote that is not in the caption', () => {
    expect(masalahCalon({ ...calon, petikan: 'tutup sepanjang Disember' }, kapsyen, kini, had)).toContain('quote is not part of the caption');
  });

  it('refuses past, impossible and far dates, in shop time', () => {
    expect(masalahCalon({ ...calon, tarikh: '2026-12-03' }, kapsyen, kini, had)).toContain('date is in the past');
    expect(masalahCalon({ ...calon, tarikh: '2026-02-30' }, kapsyen, kini, had)).toContain('date is not a real day');
    expect(masalahCalon({ ...calon, tarikh: '2027-02-03' }, kapsyen, kini, had)).toContain('date is more than 60 days ahead');
    // 23:30 UTC on 3 Dec is already 4 Dec in Kuala Lumpur.
    expect(hariIni(new Date('2026-12-03T23:30:00Z'), 'Asia/Kuala_Lumpur')).toBe('2026-12-04');
  });

  it('refuses reasons with links or handles', () => {
    const m = masalahCalon({ ...calon, sebab_en: 'see www.example.com' }, kapsyen, kini, had);
    expect(m).toContain('sebab_en may not hold links, handles or markup');
    expect(masalahCalon({ ...calon, sebab_ms: 'ikut @orang' }, kapsyen, kini, had)).toHaveLength(1);
  });
});

describe('model extractor (K33)', () => {
  const jawab = (teks: string, stop = 'end_turn'): Cipta => async () => ({ content: [{ type: 'text', text: teks, citations: null }], stop_reason: stop as 'end_turn' }) as never;

  it('sends the caption as tagged data with a JSON schema, and returns the candidates', async () => {
    const dir = sementara();
    let diterima: Parameters<Cipta>[0] | null = null;
    const cipta: Cipta = async (p) => {
      diterima = p;
      return jawab(JSON.stringify({ calon: [calon] }))(p);
    };
    const out = await ekstrakCalon(cipta, loadModel(), new KiraanPanggilan(path.join(dir, 'k.json')), kapsyen, '2026-12-04', kini, 1024);
    expect(out).toEqual([calon]);
    const p = diterima as unknown as Parameters<Cipta>[0];
    expect(p.model).toBe(loadModel().model);
    expect(p.output_config?.format?.type).toBe('json_schema');
    expect(JSON.stringify(p.messages)).toContain(`<caption>\\n${kapsyen}\\n</caption>`);
  });

  it('stops at the daily call cap without calling', async () => {
    const dir = sementara();
    const kiraan = new KiraanPanggilan(path.join(dir, 'k.json'));
    const m = { ...loadModel(), panggilan_maks_sehari: 2 };
    let panggilan = 0;
    const cipta: Cipta = async (p) => {
      panggilan += 1;
      return jawab('{"calon":[]}')(p);
    };
    await ekstrakCalon(cipta, m, kiraan, kapsyen, '2026-12-04', kini, 1024);
    await ekstrakCalon(cipta, m, kiraan, kapsyen, '2026-12-04', kini, 1024);
    await expect(ekstrakCalon(cipta, m, kiraan, kapsyen, '2026-12-04', kini, 1024)).rejects.toThrow(RalatEkstrak);
    expect(panggilan).toBe(2);
    expect(kiraan.hariIni(new Date('2026-12-05T01:00:00Z'))).toBe(0);
  });

  it('names a broken answer and a refusal', async () => {
    const k = new KiraanPanggilan(path.join(sementara(), 'k.json'));
    await expect(ekstrakCalon(jawab('{"calon":[{"jenis":"promosi"}]}'), loadModel(), k, kapsyen, '2026-12-04', kini, 1024)).rejects.toMatchObject({ kod: 'jawapan_rosak' });
    await expect(ekstrakCalon(jawab('', 'refusal'), loadModel(), k, kapsyen, '2026-12-04', kini, 1024)).rejects.toMatchObject({ kod: 'ditolak_model' });
  });
});

describe('approval tokens (5.7)', () => {
  const kerja = { id: 'k1', laman: 'ujian', slot: 'notice', teks: { ms: 'a', en: 'b' }, sumber: 'p1' };

  it('stores only the hash, works once and can be edited within the limit', () => {
    const fail = path.join(sementara(), 'kel.json');
    const stor = new StorKelulusan(fail);
    const { token } = ciptaKelulusan(stor, kerja, kini, 72);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(readFileSync(fail, 'utf8')).not.toContain(token);
    expect(() => putuskan(stor, token, true, kini, 5, { ms: 'terlalu panjang', en: 'x' })).toThrow(RalatKelulusan);
    const k = putuskan(stor, token, true, kini, 120, { ms: ' Tutup esok ', en: 'Closed tomorrow' });
    expect(k.teks).toEqual({ ms: 'Tutup esok', en: 'Closed tomorrow' });
    expect(lulusBelumDilaksana(stor, 'ujian').map((x) => x.id)).toEqual(['k1']);
    expect(() => putuskan(stor, token, true, kini, 120)).toThrow(expect.objectContaining({ kod: 'sudah_diguna' }));
  });

  it('refuses an edit that empties either language', () => {
    const stor = new StorKelulusan(path.join(sementara(), 'kel.json'));
    const { token } = ciptaKelulusan(stor, kerja, kini, 72);
    for (const suntingan of [{ ms: 'Tutup esok', en: ' ' }, { ms: '', en: 'Closed' }, { ms: '', en: '' }]) {
      expect(() => putuskan(stor, token, true, kini, 120, suntingan)).toThrow(expect.objectContaining({ kod: 'teks_kosong' }));
    }
    expect(lulusBelumDilaksana(stor, 'ujian')).toEqual([]);
  });

  it('expires after the configured hours and refuses unknown tokens', () => {
    const stor = new StorKelulusan(path.join(sementara(), 'kel.json'));
    const { token } = ciptaKelulusan(stor, kerja, kini, 72);
    expect(cariKelulusan(stor, token, new Date(kini.getTime() + 71 * 3_600_000)).kerja.id).toBe('k1');
    expect(() => cariKelulusan(stor, token, new Date(kini.getTime() + 72 * 3_600_000))).toThrow(expect.objectContaining({ kod: 'luput' }));
    expect(() => cariKelulusan(stor, 'x'.repeat(43), kini)).toThrow(expect.objectContaining({ kod: 'tiada' }));
  });
});

describe('owner notes and notices', () => {
  const s = loadSaluran();
  it('reads only `selaras <site> notis <text>` titles created after the cut-off, once', () => {
    const data = {
      notes: [
        { id: 1, title: 'selaras kedai notis Tutup 25 Disember', created: '2026-12-03T00:00:00Z', body: 'x' },
        { id: 2, title: 'selaras kedai notis lama', created: '2026-12-01T00:00:00Z' },
        { id: 3, title: 'Selaras kedai notis huruf besar', created: '2026-12-03T00:00:00Z' },
        { id: 4, title: 'lain selaras kedai notis', created: '2026-12-03T00:00:00Z' },
        { id: 5, title: 'selaras awam ya', created: '2026-12-03T00:00:00Z' },
        { id: 6, title: 'selaras kedai notis   Dua   ruang ', created: '2026-12-03T00:00:00Z' },
      ],
    };
    expect(arahanDariNota(data, s.nota.awalan, s.nota.sejak, new Set(['6']))).toEqual([{ id: '1', laman: 'kedai', teks: 'Tutup 25 Disember' }]);
    expect(arahanDariNota(null, s.nota.awalan, s.nota.sejak, new Set())).toEqual([]);
  });

  it('writes a one-line warn notice with the owner flag', () => {
    const fail = path.join(sementara(), 'n.jsonl');
    tulisNotis(fail, notisTindakan('ujian', '⏰ luluskan', kini));
    expect(JSON.parse(readFileSync(fail, 'utf8'))).toMatchObject({ tahap: 'warn', pemilik: 'suruh-hantar', mesej: '⏰ luluskan' });
    expect(() => tulisNotis(fail, notisTindakan('ujian', 'dua\nbaris', kini))).toThrow();
  });

  it('rejects state paths outside state/', () => {
    expect(() => checkSaluran({ ...s, keadaan: { ...s.keadaan, niat: '/tmp/niat.json' } })).toThrow(/state/);
  });
});
