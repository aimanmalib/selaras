// One paid read (PRD 5.1 steps 1–2): pick the wallet, read the free 402 quote, check the budget, pay with a
// deterministic key, and write exactly one ledger line for the outcome. The route's answer is returned to the
// caller and never stored whole in the ledger.
import { mayTransact, type Bajet, type Rantaian, type Sumber } from '../config.js';
import { pilihDompet, semakBajet, type BarisBayar } from '../dasar/dompet.js';
import { baris, type Baris } from '../lejar/lejar.js';
import { bayarA, type Ambil } from './dompet-a.js';
import { bayarB, type Jalan } from './dompet-b.js';
import type { HasilBayar } from './hasil.js';
import { kunciBaca } from './kunci.js';
import { bacaSebut, type SebutHarga } from './sebut.js';

export interface Alat {
  ambil: Ambil;
  jalan: Jalan;
  /** Agent Vault API key and wallet handle, from the environment; null when wallet A is not set up. */
  av: { kunciApi: string; kad: string } | null;
  tulis: (b: Baris) => void;
  kini: () => Date;
}

export interface Bacaan {
  larian: string;
  laman: string;
  jenisLaman: 'contoh' | 'sebenar';
  sumberId: string;
  input: unknown;
  larianHari: number;
  sandbox: boolean;
  lejar: readonly BarisBayar[];
  /** Force a wallet (the spending-rule test always goes to wallet A). */
  dompet?: 'A' | 'B';
}

export interface Keluaran {
  baris: Baris;
  hasil: HasilBayar | null;
}

export async function sebutHarga(ambil: Ambil, url: string, badan: string, rangkaian: string, token: string): Promise<SebutHarga> {
  const j = await ambil(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: badan });
  if (j.status !== 402) throw new Error(`expected a 402 quote, got HTTP ${j.status}`);
  return bacaSebut(JSON.parse(await j.text()) as unknown, rangkaian, token);
}

export async function bacaBerbayar(c: { bajet: Bajet; sumber: Sumber; rantaian: Rantaian }, alat: Alat, q: Bacaan): Promise<Keluaran> {
  const s = c.sumber.sumber.find((x) => x.id === q.sumberId);
  if (!s) throw new Error(`unknown source ${q.sumberId}`);
  // PRD §0.3: no mainnet transaction from any entry wallet before the attribution tag is in config.
  if (!q.sandbox && !mayTransact(c.rantaian)) throw new Error('attribution tag not set: mainnet payments are refused');
  const kini = alat.kini();
  const tulis = (jenis: Baris['jenis'], medan: Record<string, unknown>, hasil: HasilBayar | null): Keluaran => {
    const b = baris(jenis, q.larian, q.laman, { sumber: s.id, ...medan }, kini);
    alat.tulis(b);
    return { baris: b, hasil };
  };
  const dompet = q.dompet ?? pilihDompet(c.bajet, { jenisLaman: q.jenisLaman, avSedia: alat.av !== null, lejar: q.lejar, kini });
  if (dompet === 'A' && (!alat.av || q.sandbox)) return tulis('ditolak-bajet', { dompet, sebab: 'wallet A is not set up (or sandbox run)' }, null);
  const url = `${c.sumber.gerbang_buy}${s.laluan}`;
  const badan = JSON.stringify(q.input);
  const token = q.sandbox ? c.bajet.dompet_b.token_sandbox : c.bajet.dompet_b.token;
  const sebut = await sebutHarga(alat.ambil, url, badan, q.sandbox ? 'celo-sepolia' : 'celo', token);
  const k = semakBajet(c.bajet, dompet, sebut.harga, s.harga_maks, q.lejar, kini);
  if (!k.ok) return tulis(k.jenis, { dompet, harga: sebut.harga, sebab: k.sebab }, null);
  const kunci = kunciBaca(q.laman, s.id, kini, q.larianHari);
  const hasil =
    dompet === 'A' && alat.av
      ? await bayarA(alat.ambil, c.bajet.agent_vault, alat.av.kunciApi, { kad: alat.av.kad, url, kaedah: 'POST', badan, maks: s.harga_maks, kunci })
      : await bayarB(alat.jalan, c.bajet.dompet_b, { url, kaedah: 'POST', badan, maks: s.harga_maks, sandbox: q.sandbox, idEjen: c.rantaian.id_ejen === null ? null : String(c.rantaian.id_ejen) });
  const asas = { dompet, kunci_idempoten: kunci, laluan: s.laluan, rangkaian: q.sandbox ? 'celo-sepolia' : 'celo', sandbox: q.sandbox };
  switch (hasil.jenis) {
    case 'bayar':
      return tulis('bayar', {
        ...asas,
        pembayar: q.sandbox ? null : dompet === 'A' ? c.rantaian.dompet_peti : c.rantaian.dompet_ejen,
        penerima: sebut.penerima,
        jumlah: hasil.jumlah ?? String(sebut.harga),
        token: hasil.token ?? sebut.token,
        hash: hasil.hash,
        status_http: hasil.statusHttp,
      }, hasil);
    case 'menunggu-pemilik':
      return tulis('menunggu-pemilik', { ...asas, id_kelulusan: hasil.idKelulusan, tamat: hasil.tamat }, hasil);
    case 'ditolak-had':
      return tulis('ditolak-had', { ...asas, harga: sebut.harga, kod: hasil.kod, badan_jawapan: hasil.badan }, hasil);
    case 'ralat':
      return tulis('ralat', { ...asas, kod: hasil.kod, mesej: hasil.mesej, dihantar: hasil.dihantar, kunci_sama_sahaja: hasil.kunciSamaSahaja, status_http: hasil.statusHttp ?? null, selesai: hasil.selesai ?? null }, hasil);
  }
}
