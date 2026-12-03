// Tiny PNG helpers: decide whether a screenshot is all black (the expected Agent Vault capture after a token fill),
// and write plain PNGs for the fake driver. 8-bit greyscale, RGB and RGBA only; anything else counts as "not black".
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 6: 4 };

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** A solid RGB image. */
export function pngPadu(lebar: number, tinggi: number, rgb: [number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lebar, 0);
  ihdr.writeUInt32BE(tinggi, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.alloc(1 + lebar * 3);
  for (let x = 0; x < lebar; x++) row.set(rgb, 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: tinggi }, () => row));
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** True when every colour sample is at or below `ambang` (alpha ignored). */
export function pngHitam(buf: Uint8Array, ambang = 8): boolean {
  const png = Buffer.from(buf);
  if (png.length < 33 || !png.subarray(0, 8).equals(SIGNATURE)) return false;
  let off = 8;
  let lebar = 0;
  let tinggi = 0;
  let ch = 0;
  const idat: Buffer[] = [];
  while (off + 8 <= png.length) {
    const len = png.readUInt32BE(off);
    const type = png.toString('ascii', off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      lebar = data.readUInt32BE(0);
      tinggi = data.readUInt32BE(4);
      const depth = data[8];
      const colour = data[9] ?? -1;
      if (depth !== 8 || data[12] !== 0 || !(colour in CHANNELS)) return false;
      ch = CHANNELS[colour] ?? 0;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  if (lebar === 0 || tinggi === 0 || ch === 0) return false;
  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch {
    return false;
  }
  const stride = lebar * ch;
  if (raw.length < tinggi * (stride + 1)) return false;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < tinggi; y++) {
    const start = y * (stride + 1);
    const filter = raw[start];
    const line = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const x = raw[start + 1 + i] ?? 0;
      const a = i >= ch ? (line[i - ch] ?? 0) : 0;
      const b = prev[i] ?? 0;
      const c = i >= ch ? (prev[i - ch] ?? 0) : 0;
      const v = filter === 0 ? x : filter === 1 ? x + a : filter === 2 ? x + b : filter === 3 ? x + ((a + b) >> 1) : filter === 4 ? x + paeth(a, b, c) : -1;
      if (v < 0) return false;
      const sample = v & 0xff;
      line[i] = sample;
      const isAlpha = ch === 4 && i % 4 === 3;
      if (!isAlpha && sample > ambang) return false;
    }
    prev = line;
  }
  return true;
}
