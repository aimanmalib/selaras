// The visitor's address for rate limits. cf-connecting-ip is believed only when the hop that reached our proxy is a
// Cloudflare address; anyone else could type that header themselves.
import { BlockList, isIP } from 'node:net';

export function senaraiBlok(cidrs: string[]): BlockList {
  const b = new BlockList();
  for (const c of cidrs) {
    const [addr, len] = c.split('/');
    const jenis = isIP(addr ?? '') === 6 ? 'ipv6' : 'ipv4';
    if (!addr || isIP(addr) === 0 || len === undefined) throw new Error(`bad CIDR: ${c}`);
    b.addSubnet(addr, Number(len), jenis);
  }
  return b;
}

function bersih(ip: string): string {
  const t = ip.trim();
  return t.startsWith('::ffff:') && isIP(t.slice(7)) === 4 ? t.slice(7) : t;
}

function dalam(b: BlockList, ip: string): boolean {
  const v = isIP(ip);
  return v !== 0 && b.check(ip, v === 6 ? 'ipv6' : 'ipv4');
}

export interface Pengenal {
  dipercayai: BlockList;
  cloudflare: BlockList;
}

/**
 * peer = socket address. When the peer is our own proxy (Traefik on a private network), the last X-Forwarded-For hop is
 * the address that reached the proxy. Only when that hop is Cloudflare do we take cf-connecting-ip.
 */
export function ipPelawat(p: Pengenal, peer: string, xff: string | undefined, cf: string | undefined): string {
  let hop = bersih(peer);
  if (dalam(p.dipercayai, hop) && xff) {
    const hops = xff.split(',').map(bersih).filter((h) => isIP(h) !== 0);
    const akhir = hops.at(-1);
    if (akhir) hop = akhir;
  }
  if (cf && dalam(p.cloudflare, hop)) {
    const c = bersih(cf);
    if (isIP(c) !== 0) return c;
  }
  return hop;
}
