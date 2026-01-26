/**
 * i18n system - localization for game output and prompts
 */

import type { Locale } from '../types/index.js';
import type { I18nStrings } from './types.js';
import { en } from './locales/en.js';
import { zhTW } from './locales/zh-TW.js';

export type { I18nStrings, RoleStrings } from './types.js';

/** All available i18n locales */
const locales: Record<Locale, I18nStrings> = {
  'en': en,
  'zh-TW': zhTW,
};

/**
 * Get localization strings for a given locale
 */
export function getI18n(locale: Locale): I18nStrings {
  const strings = locales[locale];
  if (!strings) {
    throw new Error(`Unknown locale: ${locale}`);
  }
  return strings;
}

/**
 * Check if a locale is supported
 */
export function isValidLocale(locale: string): locale is Locale {
  return locale in locales;
}

/**
 * Get all supported locales
 */
export function getSupportedLocales(): readonly Locale[] {
  return Object.keys(locales) as Locale[];
}

// Cached abstain keywords Set for O(1) lookup (lazy initialized)
let cachedAbstainKeywordsSet: ReadonlySet<string> | null = null;

/**
 * Get the cached Set of abstain keywords (internal, for O(1) lookup)
 */
function getAbstainKeywordsSet(): ReadonlySet<string> {
  if (cachedAbstainKeywordsSet === null) {
    const keywords = new Set<string>();
    for (const locale of Object.values(locales)) {
      for (const keyword of locale.abstainKeywords) {
        keywords.add(keyword.toLowerCase());
      }
    }
    cachedAbstainKeywordsSet = keywords;
  }
  return cachedAbstainKeywordsSet;
}

/**
 * Get all abstain keywords from all locales (for response parsing)
 * Returns a unique set of keywords, case-insensitive
 */
export function getAllAbstainKeywords(): readonly string[] {
  return Array.from(getAbstainKeywordsSet());
}

/**
 * Check if a value represents abstaining (matches any abstain keyword)
 *
 * @param value - The value to check (player name or abstain keyword)
 * @returns true if value is null, undefined, empty, or matches any abstain keyword
 *
 * @example
 * isAbstainValue(null)        // true
 * isAbstainValue('abstain')   // true
 * isAbstainValue('棄權')       // true
 * isAbstainValue('ABSTAIN')   // true (case-insensitive)
 * isAbstainValue('  pass  ')  // true (trimmed)
 * isAbstainValue('Alice')     // false
 */
export function isAbstainValue(value: string | null | undefined): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  const normalized = value.toLowerCase().trim();
  if (normalized === '') {
    return true;
  }
  return getAbstainKeywordsSet().has(normalized);
}

// Re-export individual locales for direct import if needed
export { en } from './locales/en.js';
export { zhTW } from './locales/zh-TW.js';
