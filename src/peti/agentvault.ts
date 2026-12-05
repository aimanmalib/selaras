// The real Agent Vault backend (PRD §5.3, K17). It implements the same `PetiBackend`/`Pelayar` pair as the fake in
// palsu.ts, on top of the public SDK `@agentvault/playwright`. The SDK module is handed in, never imported here:
// the factory in av-kilang.ts loads it at run time, and tests hand in a stand-in with the SDK's shapes.
//
// The adapter only calls the SDK members typed below. The SDK page also has `evaluate`, `snapshot`, `networkLog` and
// friends; they are left out of `HalamanAv` on purpose so that a call to them does not type-check, and the contract
// test hands in a page that throws on any member not in `KAEDAH_HALAMAN_AV`.
import type { LogMasuk, Pelayar, Pemerhatian, PetiBackend } from './jenis.js';

/** Shapes recorded from the SDK's dist/index.d.ts (`@agentvault/playwright` 0.0.1), only the fields we read. */
export interface LogMasukAv {
  label: string;
  website?: string;
  tokens: { username?: string; email?: string; password: string; totp?: string };
}

export interface TokenUntukUrlAv {
  logins: LogMasukAv[];
}

export interface PemerhatianAv {
  passwordField: boolean;
  identifierField: boolean;
  error: boolean;
  rateLimited: boolean;
  signInPrompt: boolean;
  accountControl: boolean;
}

export interface PengesananCabaranAv {
  detected: boolean;
}

export interface HalamanAv {
  goto(url: string, opts?: { timeout?: number }): Promise<unknown>;
  fill(selector: string, value: string, opts?: { timeout?: number }): Promise<unknown>;
  click(selector: string): Promise<unknown>;
  press(selector: string, key: string): Promise<unknown>;
  waitForSelector(selector: string, opts?: { timeout?: number; state?: 'visible' }): Promise<void>;
  locator(selector: string): { count(): Promise<number> };
  observe(): Promise<PemerhatianAv>;
  detectChallenge(): Promise<PengesananCabaranAv>;
  screenshot(): Promise<Uint8Array>;
  close(): Promise<void>;
}

/** The only page members the adapter touches. A page stand-in that allows nothing else proves it. */
export const KAEDAH_HALAMAN_AV = ['goto', 'fill', 'click', 'press', 'waitForSelector', 'locator', 'observe', 'detectChallenge', 'screenshot', 'close'] as const;

export interface PelayarAv {
  newPage(): Promise<HalamanAv>;
  close(): Promise<void>;
}

export interface PilihanLancarAv {
  apiKey: string;
  proxyUrl: string;
}

export interface SdkAv {
  tokensForUrl(url: string, opts: { apiKey: string }): Promise<TokenUntukUrlAv>;
  chromium: { launch(opts: PilihanLancarAv): Promise<PelayarAv> };
}

export interface KelayakanAv {
  /** SELF_AGENT_PAY_API_KEY. Held by the adapter and passed to the SDK only. */
  apiKey: string;
  /** SELF_AGENT_PAY_PROXY_URL. */
  proxyUrl: string;
}

/** Catalogue login → our token-only shape. A login with no website matches nothing (its URL lock fails closed). */
export function logMasukDariAv(lm: LogMasukAv): LogMasuk | null {
  if (lm.website === undefined || lm.website === '') return null;
  const emel = lm.tokens.email ?? lm.tokens.username;
  return {
    id: `${lm.label}@${lm.website}`,
    hos: lm.website,
    label: lm.label,
    token: emel === undefined ? { kata_laluan: lm.tokens.password } : { emel, kata_laluan: lm.tokens.password },
  };
}

export class PetiAgentVault implements PetiBackend {
  readonly #sdk: SdkAv;
  readonly #k: KelayakanAv;

  constructor(sdk: SdkAv, kelayakan: KelayakanAv) {
    this.#sdk = sdk;
    this.#k = kelayakan;
  }

  async katalog(url: string): Promise<LogMasuk[]> {
    const pandangan = await this.#sdk.tokensForUrl(url, { apiKey: this.#k.apiKey });
    const hos = new URL(url).host;
    // The SDK matches parent domains too; the session wrapper locks a token to one host, so keep exact hosts only.
    return pandangan.logins.map(logMasukDariAv).filter((lm): lm is LogMasuk => lm !== null && lm.hos === hos);
  }

  async bukaPelayar(): Promise<Pelayar> {
    const pelayar = await this.#sdk.chromium.launch({ apiKey: this.#k.apiKey, proxyUrl: this.#k.proxyUrl });
    try {
      return new PelayarAgentVault(pelayar, await pelayar.newPage());
    } catch (err) {
      await pelayar.close().catch(() => undefined);
      throw err;
    }
  }
}

class PelayarAgentVault implements Pelayar {
  readonly #pelayar: PelayarAv;
  readonly #halaman: HalamanAv;
  /** Where a key press goes: the SDK presses on a selector, our interface presses "here". */
  #fokus = 'body';

  constructor(pelayar: PelayarAv, halaman: HalamanAv) {
    this.#pelayar = pelayar;
    this.#halaman = halaman;
  }

  async pergi(url: string): Promise<void> {
    await this.#halaman.goto(url);
  }

  async klik(pemilih: string): Promise<void> {
    await this.#halaman.click(pemilih);
    this.#fokus = pemilih;
  }

  async tekan(kekunci: string): Promise<void> {
    await this.#halaman.press(this.#fokus, kekunci);
  }

  async isi(pemilih: string, teks: string): Promise<void> {
    await this.#halaman.fill(pemilih, teks);
    this.#fokus = pemilih;
  }

  async isiToken(pemilih: string, token: string): Promise<void> {
    // The proxy swaps the token for the credential inside its own browser; this process never sees the value.
    await this.#halaman.fill(pemilih, token);
    this.#fokus = pemilih;
  }

  async kira(pemilih: string): Promise<number> {
    return this.#halaman.locator(pemilih).count();
  }

  async tunggu(pemilih: string, masaMs: number): Promise<void> {
    await this.#halaman.waitForSelector(pemilih, { timeout: masaMs, state: 'visible' });
  }

  async perhati(): Promise<Pemerhatian> {
    const p = await this.#halaman.observe();
    const c = await this.#halaman.detectChallenge();
    return {
      nampakLogMasuk: p.passwordField || p.identifierField,
      sudahMasuk: p.accountControl && !p.signInPrompt && !p.passwordField,
      ralat: p.error || p.rateLimited,
      cabaran: c.detected,
    };
  }

  async tangkap(): Promise<Uint8Array> {
    // Kept for the evidence file only (sesi.ts). After a token fill the proxy returns a full blackout.
    return Uint8Array.from(await this.#halaman.screenshot());
  }

  async tutup(): Promise<void> {
    await this.#halaman.close().catch(() => undefined);
    await this.#pelayar.close();
  }
}
