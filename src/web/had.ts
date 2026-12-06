// Sliding-window limit, in memory: n attempts per window for each key (PRD 5.2: 5 sign-ins per 10 minutes per IP).
// cuba() counts every call (try-it runs); tersekat() + catat() count only what the caller records (failed sign-ins),
// so the vault, which signs in from one proxy address for every run, is not locked out by its own successes.
export class HadKadar {
  private readonly cubaan = new Map<string, number[]>();

  constructor(
    private readonly maks: number,
    private readonly tetingkapMs: number,
    private readonly jam: () => number = Date.now,
  ) {}

  /** Records one attempt. False when the key has already used its allowance in the window. */
  cuba(kunci: string): boolean {
    const kini = this.jam();
    const baki = (this.cubaan.get(kunci) ?? []).filter((t) => kini - t < this.tetingkapMs);
    if (baki.length >= this.maks) {
      this.cubaan.set(kunci, baki);
      return false;
    }
    baki.push(kini);
    this.cubaan.set(kunci, baki);
    if (this.cubaan.size > 10_000) this.sapu(kini);
    return true;
  }

  /** True when the key has used its allowance in the window; records nothing. */
  tersekat(kunci: string): boolean {
    const kini = this.jam();
    const baki = (this.cubaan.get(kunci) ?? []).filter((t) => kini - t < this.tetingkapMs);
    this.cubaan.set(kunci, baki);
    return baki.length >= this.maks;
  }

  /** Records one attempt without checking (a failed sign-in). */
  catat(kunci: string): void {
    const kini = this.jam();
    this.cubaan.set(kunci, [...(this.cubaan.get(kunci) ?? []).filter((t) => kini - t < this.tetingkapMs), kini]);
    if (this.cubaan.size > 10_000) this.sapu(kini);
  }

  private sapu(kini: number): void {
    for (const [k, v] of this.cubaan) if (v.every((t) => kini - t >= this.tetingkapMs)) this.cubaan.delete(k);
  }
}
