import { describe, expect, it } from 'vitest';
import { LANGS, format, keyGaps, loadMessages, t } from '../src/i18n.js';

describe('locales', () => {
  it('English and Malay files carry the same keys', () => {
    const en = loadMessages('en');
    const ms = loadMessages('ms');
    expect(keyGaps(en, ms)).toEqual([]);
  });

  it('every language uses the same placeholders for each key', () => {
    const [first, ...rest] = LANGS.map((l) => loadMessages(l));
    const holes = (s: string | undefined) => [...(s ?? '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    expect(first).toBeDefined();
    for (const other of rest) {
      for (const [key, text] of Object.entries(first ?? {})) {
        expect(holes(other[key]), key).toEqual(holes(text));
      }
    }
  });

  it('keyGaps names keys missing on either side', () => {
    expect(keyGaps({ a: 'x', b: 'y' }, { b: 'y', c: 'z' })).toEqual(['a', 'c']);
  });

  it('format refuses a template with a missing value', () => {
    expect(format('Closed on {date}', { date: '8 Dec' })).toBe('Closed on 8 Dec');
    expect(() => format('Closed on {date}: {reason}', { date: '8 Dec' })).toThrow(/reason/);
  });

  it('t throws on an unknown key instead of printing it', () => {
    expect(() => t({}, 'nope')).toThrow(/unknown text key/);
  });
});
