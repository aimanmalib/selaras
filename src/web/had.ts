// Sliding-window limit, in memory: n attempts per window for each key (PRD 5.2: 5 sign-ins per 10 minutes per IP).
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

  private sapu(kini: number): void {
    for (const [k, v] of this.cubaan) if (v.every((t) => kini - t >= this.tetingkapMs)) this.cubaan.delete(k);
  }
}
