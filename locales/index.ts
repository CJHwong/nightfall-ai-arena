/**
 * Locale exports
 *
 * To add a new language:
 *   1. Create a new file (e.g., ja.ts for Japanese)
 *   2. Import and add it to the LOCALES object below
 */

import type { GameLocale, LocaleCode } from './types.js';
import { en } from './en.js';
import { zhTW } from './zh-TW.js';

export type { GameLocale, LocaleCode };

/** All available locales */
export const LOCALES: Record<string, GameLocale> = {
  en,
  'zh-TW': zhTW,
};

/** Default locale code */
export const DEFAULT_LOCALE: LocaleCode = 'en';

/** Get locale by code, falls back to default */
export function getUILocale(code: string): GameLocale {
  return LOCALES[code] ?? LOCALES[DEFAULT_LOCALE]!;
}

/** Get all available locale codes */
export function getAvailableLocales(): string[] {
  return Object.keys(LOCALES);
}

/** Get locale display names for menu */
export function getLocaleOptions(): Array<{ code: string; name: string }> {
  return Object.values(LOCALES).map(l => ({ code: l.code, name: l.name }));
}
