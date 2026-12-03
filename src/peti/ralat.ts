// Agent Vault error codes, each handled by name (PRD §5.3 + red-team note R18).
// The list is the vendor's contract, so it lives in code; the retry wait and the text shown to people live in config and locales.

/** What the run does when a code comes back. */
export type Tindakan = 'cuba_kemudian' | 'berhenti' | 'berhenti_lapor';

export const KOD_RALAT_PETI = {
  // PRD §5.3
  login_blocked: 'berhenti_lapor',
  token_not_found: 'berhenti_lapor',
  scope_denied: 'berhenti_lapor',
  fill_rejected: 'berhenti',
  sensitive_data_blocked: 'berhenti',
  challenge_required: 'berhenti_lapor',
  rate_limited: 'cuba_kemudian',
  idle_timeout: 'cuba_kemudian',
  hard_timeout: 'cuba_kemudian',
  request_timeout: 'cuba_kemudian',
  // red-team note R18
  session_limit: 'cuba_kemudian',
  plan_quota_reached: 'berhenti_lapor',
  limit_reached: 'berhenti',
  card_paused: 'berhenti_lapor',
  merchant_blocked: 'berhenti_lapor',
  insecure_page: 'berhenti_lapor',
  evaluate_disabled: 'berhenti',
  payment_released: 'berhenti',
  egress_unavailable: 'cuba_kemudian',
} as const satisfies Record<string, Tindakan>;

export type KodRalatPeti = keyof typeof KOD_RALAT_PETI;

export function isKodRalatPeti(v: unknown): v is KodRalatPeti {
  return typeof v === 'string' && Object.hasOwn(KOD_RALAT_PETI, v);
}

export class RalatPeti extends Error {
  override name = 'RalatPeti';
  readonly kod: KodRalatPeti;
  readonly tindakan: Tindakan;

  /** `sebab` must never carry a field value, token or password: it ends up in logs and session records. */
  constructor(kod: KodRalatPeti, sebab = '') {
    super(sebab === '' ? kod : `${kod}: ${sebab}`);
    this.kod = kod;
    this.tindakan = KOD_RALAT_PETI[kod];
  }

  /** Locale key for the sentence shown to the owner (locales/*.json). */
  get kunciTeks(): string {
    return `peti.${this.kod}`;
  }
}

/** Turn whatever the SDK threw into a named error. Unknown codes are re-thrown unchanged: guessing would hide a new failure. */
export function daripadaSdk(err: unknown): RalatPeti {
  if (err instanceof RalatPeti) return err;
  const kod = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : undefined;
  if (isKodRalatPeti(kod)) return new RalatPeti(kod);
  throw err;
}
