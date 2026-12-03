// Shapes shared by the vault driver, the real Agent Vault adapter and the fake used in tests.
// Nothing here can carry a password: a login is known only by its tokens.

/** One saved login as the vault catalogue shows it to this API key: tokens only. */
export interface LogMasuk {
  id: string;
  /** Host the login belongs to, e.g. "selaras.sasateguh.com". */
  hos: string;
  label: string;
  token: { emel?: string; kata_laluan: string };
}

export interface Pemerhatian {
  nampakLogMasuk: boolean;
  sudahMasuk: boolean;
  ralat: boolean;
  cabaran: boolean;
}

/**
 * The low-level browser a backend gives us (the Agent Vault SDK, or the fake).
 * It has no way to run page scripts, read field values or touch the clipboard, and the wrapper in sesi.ts adds none.
 */
export interface Pelayar {
  pergi(url: string): Promise<void>;
  klik(pemilih: string): Promise<void>;
  tekan(kekunci: string): Promise<void>;
  isi(pemilih: string, teks: string): Promise<void>;
  isiToken(pemilih: string, token: string): Promise<void>;
  kira(pemilih: string): Promise<number>;
  tunggu(pemilih: string, masaMs: number): Promise<void>;
  perhati(): Promise<Pemerhatian>;
  tangkap(): Promise<Uint8Array>;
  tutup(): Promise<void>;
}

export interface PetiBackend {
  /** Logins this key may use on the page at `url`. */
  katalog(url: string): Promise<LogMasuk[]>;
  bukaPelayar(): Promise<Pelayar>;
}

export interface Tangkapan {
  png: Uint8Array;
  hitam: boolean;
}

/** Evidence written for every session (PRD §5.3). Counts and flags only: never a value. */
export interface RekodSesi {
  mula: string;
  tamat: string | null;
  hos: string[];
  isian: { token_log_masuk: number; teks_biasa: number };
  buta: boolean;
  kod_ralat: string | null;
  tangkapan: { sebelum: RingkasanTangkapan | null; selepas: RingkasanTangkapan | null };
}

export interface RingkasanTangkapan {
  sha256: string;
  bait: number;
  hitam: boolean;
}
