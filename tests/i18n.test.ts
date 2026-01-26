/**
 * Tests for i18n abstain keyword functions
 */

import { describe, it, expect } from 'vitest';
import { getAllAbstainKeywords, isAbstainValue } from '../src/i18n/index.js';

describe('i18n abstain keyword functions', () => {
  describe('getAllAbstainKeywords', () => {
    it('should return all unique keywords from all locales', () => {
      const keywords = getAllAbstainKeywords();
      expect(keywords.length).toBeGreaterThan(0);
      expect(new Set(keywords).size).toBe(keywords.length);
    });

    it('should return lowercase normalized keywords', () => {
      const keywords = getAllAbstainKeywords();
      keywords.forEach(kw => {
        expect(kw).toBe(kw.toLowerCase());
        expect(kw).toBe(kw.trim());
      });
    });

    it('should include both English and Chinese keywords', () => {
      const keywords = getAllAbstainKeywords();
      expect(keywords).toContain('abstain');
      expect(keywords).toContain('pass');
      expect(keywords).toContain('skip');
      expect(keywords).toContain('none');
      expect(keywords).toContain('棄權');
      expect(keywords).toContain('放棄');
      expect(keywords).toContain('不投票');
    });

    it('should return same values on multiple calls (cache test)', () => {
      const first = getAllAbstainKeywords();
      const second = getAllAbstainKeywords();
      expect(first).toEqual(second);
    });
  });

  describe('isAbstainValue', () => {
    it('should return true for null', () => {
      expect(isAbstainValue(null)).toBe(true);
    });

    it('should return true for undefined', () => {
      expect(isAbstainValue(undefined)).toBe(true);
    });

    it('should return true for empty string', () => {
      expect(isAbstainValue('')).toBe(true);
    });

    it('should return true for whitespace-only string', () => {
      expect(isAbstainValue('   ')).toBe(true);
      expect(isAbstainValue('\t\n')).toBe(true);
    });

    it('should recognize all English abstain keywords', () => {
      expect(isAbstainValue('abstain')).toBe(true);
      expect(isAbstainValue('pass')).toBe(true);
      expect(isAbstainValue('skip')).toBe(true);
      expect(isAbstainValue('none')).toBe(true);
    });

    it('should recognize all Chinese abstain keywords', () => {
      expect(isAbstainValue('棄權')).toBe(true);
      expect(isAbstainValue('放棄')).toBe(true);
      expect(isAbstainValue('不投票')).toBe(true);
    });

    it('should be case-insensitive', () => {
      expect(isAbstainValue('ABSTAIN')).toBe(true);
      expect(isAbstainValue('AbStAiN')).toBe(true);
      expect(isAbstainValue('PaSs')).toBe(true);
      expect(isAbstainValue('SKIP')).toBe(true);
      expect(isAbstainValue('NoNe')).toBe(true);
    });

    it('should trim whitespace', () => {
      expect(isAbstainValue('  abstain  ')).toBe(true);
      expect(isAbstainValue('\t棄權\n')).toBe(true);
      expect(isAbstainValue('  pass')).toBe(true);
      expect(isAbstainValue('skip  ')).toBe(true);
    });

    it('should reject non-abstain values', () => {
      expect(isAbstainValue('Alice')).toBe(false);
      expect(isAbstainValue('Bob')).toBe(false);
      expect(isAbstainValue('vote')).toBe(false);
      expect(isAbstainValue('random')).toBe(false);
      expect(isAbstainValue('玩家一')).toBe(false);
    });

    it('should handle all keywords from getAllAbstainKeywords', () => {
      const allKeywords = getAllAbstainKeywords();
      for (const keyword of allKeywords) {
        expect(isAbstainValue(keyword)).toBe(true);
      }
    });
  });
});
