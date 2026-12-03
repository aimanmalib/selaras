// Named Agent Vault errors and the PNG black check (PRD §5.3, red-team note R18).
import { describe, expect, it } from 'vitest';
import { loadMessages } from '../src/i18n.js';
import { pngHitam, pngPadu } from '../src/peti/png.js';
import { KOD_RALAT_PETI, RalatPeti, daripadaSdk } from '../src/peti/ralat.js';

function ada<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('expected a value');
  return v;
}

const PRD_5_3 = ['login_blocked', 'token_not_found', 'scope_denied', 'fill_rejected', 'sensitive_data_blocked', 'challenge_required', 'rate_limited', 'idle_timeout', 'hard_timeout', 'request_timeout'];
const R18 = ['session_limit', 'plan_quota_reached', 'limit_reached', 'card_paused', 'merchant_blocked', 'insecure_page', 'evaluate_disabled', 'payment_released', 'egress_unavailable'];

describe('named error codes', () => {
  it('cover PRD §5.3 and red-team note R18 exactly', () => {
    expect(Object.keys(KOD_RALAT_PETI).sort()).toEqual([...PRD_5_3, ...R18].sort());
  });

  it('every code has English and Malay text; wait codes name the wait', () => {
    for (const lang of ['en', 'ms'] as const) {
      const m = loadMessages(lang);
      for (const [kod, tindakan] of Object.entries(KOD_RALAT_PETI)) {
        const teks = m[`peti.${kod}`];
        expect(teks, `${lang} peti.${kod}`).toBeTruthy();
        expect(ada(teks).includes('{saat}')).toBe(tindakan === 'cuba_kemudian');
      }
    }
  });

  it('bot checks stop and report; session_limit waits', () => {
    expect(new RalatPeti('challenge_required').tindakan).toBe('berhenti_lapor');
    expect(new RalatPeti('session_limit').tindakan).toBe('cuba_kemudian');
    expect(new RalatPeti('limit_reached').kunciTeks).toBe('peti.limit_reached');
  });

  it('maps SDK errors by code and re-throws unknown ones', () => {
    expect(daripadaSdk(Object.assign(new Error('x'), { code: 'card_paused' })).kod).toBe('card_paused');
    const aneh = Object.assign(new Error('x'), { code: 'something_new' });
    expect(() => daripadaSdk(aneh)).toThrow(aneh);
  });
});

describe('black capture check', () => {
  it('tells black from not black', () => {
    expect(pngHitam(pngPadu(4, 3, [0, 0, 0]))).toBe(true);
    expect(pngHitam(pngPadu(4, 3, [255, 47, 0]))).toBe(false);
    expect(pngHitam(new Uint8Array([1, 2, 3]))).toBe(false);
  });
});
