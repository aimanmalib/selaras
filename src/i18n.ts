// UI text lives in locales/*.json, never in code (PRD K20). English at "/", Malay at "/ms".
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './config.js';

export const LANGS = ['en', 'ms'] as const;
export type Lang = (typeof LANGS)[number];
export type Messages = Record<string, string>;

export function isLang(v: string): v is Lang {
  return (LANGS as readonly string[]).includes(v);
}

export function loadMessages(lang: Lang, root = REPO_ROOT): Messages {
  const raw = JSON.parse(readFileSync(path.join(root, 'locales', `${lang}.json`), 'utf8')) as unknown;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`locales/${lang}.json must be an object`);
  }
  const out: Messages = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`locales/${lang}.json: "${key}" must be non-empty text`);
    }
    out[key] = value;
  }
  return out;
}

/** Keys present in one language file and missing from the other. Empty when both match. */
export function keyGaps(a: Messages, b: Messages): string[] {
  const left = Object.keys(a).filter((k) => !(k in b));
  const right = Object.keys(b).filter((k) => !(k in a));
  return [...left, ...right].sort();
}

/** Fill {name} placeholders. A missing value throws, so a half-built notice never reaches a website. */
export function format(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`missing value for {${name}}`);
    return value;
  });
}

export function t(messages: Messages, key: string, values: Record<string, string> = {}): string {
  const template = messages[key];
  if (template === undefined) throw new Error(`unknown text key: ${key}`);
  return format(template, values);
}
