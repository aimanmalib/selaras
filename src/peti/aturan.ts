// Rules the driver applies before a call reaches the vault proxy (mirror of Agent Vault's own blocks, PRD §5.3 / K5).

const TEXT_ENGINES = [
  /:has-text\((.*?)\)/gs,
  /:text\((.*?)\)/gs,
  /:text-is\((.*?)\)/gs,
  /:text-matches\((.*?)\)/gs,
  /(?:^|>>\s*)(?:internal:)?text=([^>]*)/gs,
  /(?:^|>>\s*)(?:internal:)?has-text=([^>]*)/gs,
  /(?:^|>>\s*)(?:internal:)?label=([^>]*)/gs,
  /getByText\((.*?)\)/gs,
];

const DIGIT_TEST = /[0-9]|\\d|\\p\{N|\[\^?\s*0\s*-|\\x3|\\u003/;

/**
 * Why a selector may not be used once the session is blind, or null when it is fine.
 * Blocked: anything that tests a field's value, and any text match that involves digits.
 */
export function sebabPemilihDitolak(pemilih: string): string | null {
  const s = pemilih.trim();
  if (/\[\s*value\s*[~|^$*]?=?/i.test(s) || /@value\b/i.test(s) || /:checked\b|:placeholder-shown\b/i.test(s)) {
    return 'selector tests a field value';
  }
  if (/^(xpath=|\/\/|\.\.\/)/.test(s) && /text\(\)|string\(|normalize-space/i.test(s) && DIGIT_TEST.test(s)) {
    return 'xpath text test with digits';
  }
  for (const re of TEXT_ENGINES) {
    for (const m of s.matchAll(re)) {
      if (DIGIT_TEST.test(m[1] ?? '')) return 'text match with digits';
    }
  }
  return null;
}

const CREDENTIAL_FIELD = /type\s*=\s*["']?password|name\s*=\s*["']?[^"'\]]*(pass|pwd|kata)|autocomplete\s*=\s*["']?(current|new)-password|#[\w-]*(password|passwd|pwd)\b/i;

/** A selector that points at a password field. Only a vault token may be filled there. */
export function medanKelayakan(pemilih: string): boolean {
  return CREDENTIAL_FIELD.test(pemilih);
}

/** Agent Vault proxy sessions only open HTTPS pages. */
export function urlSelamat(url: string): URL | null {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}
