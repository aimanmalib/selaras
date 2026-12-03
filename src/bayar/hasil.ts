// What a payment attempt came to, for either wallet. The run (PRD 5.1 step 2) turns each into one ledger line.

export type Dompet = 'A' | 'B';

export type HasilBayar =
  | {
      jenis: 'bayar';
      dompet: Dompet;
      hash: string | null;
      jumlah: string | null;
      token: string | null;
      rangkaian: string | null;
      statusHttp: number;
      /** The route's answer, parsed JSON or null; never written to the ledger whole. */
      jawapan: unknown;
    }
  | { jenis: 'menunggu-pemilik'; dompet: Dompet; idKelulusan: string | null; tamat: string | null }
  | {
      jenis: 'ditolak-had';
      dompet: Dompet;
      kod: string;
      /** The refusal body exactly as the wallet's controls sent it (R5: the proof is Agent Vault's own answer). */
      badan: unknown;
    }
  | {
      jenis: 'ralat';
      dompet: Dompet;
      kod: string;
      mesej: string;
      /** Whether a payment may have reached the seller. Unknown counts as yes. */
      dihantar: boolean;
      /** HTTP status of the route when one came back (wallet B), else absent. */
      statusHttp?: number;
      /** false when the gateway said the payment was not settled; null when unknown. */
      selesai?: boolean | null;
      /** Retry only with the same key (outcome not yet known); a new key could pay twice. */
      kunciSamaSahaja: boolean;
    };

/** Card-control refusals (Agent Vault error codes). Only these become `ditolak-had`; our own guards never do. */
export const KOD_HAD: readonly string[] = ['limit_reached', 'plan_quota_reached', 'merchant_blocked', 'card_paused', 'account_paused'];

/** Codes after which a call must reuse the same idempotency key (Agent Vault error codes, "With the same key"). */
export const KOD_KUNCI_SAMA: readonly string[] = [
  'payment_rejected',
  'payment_outcome_unknown',
  'payment_in_progress',
  'write_outcome_unknown',
  'timeout',
  'rate_limited',
  'server_draining',
];
