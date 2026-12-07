import { describe, expect, it } from 'vitest';
import {
  normalizeSubjectCode,
  tokenizeSubjectQuery,
} from '../search-tokens';

describe('subject code normalization and tokenization', () => {
  it('normalizes hyphenated and spaced subject codes', () => {
    expect(normalizeSubjectCode('PCC-CS301')).toBe('PCCCS301');
    expect(normalizeSubjectCode('pcc cs-301')).toBe('PCCCS301');
    expect(normalizeSubjectCode('cs 301')).toBe('CS301');
  });

  it('allows CS301 query to match normalized PCCCS301 substring', () => {
    const stored = normalizeSubjectCode('PCC-CS301');
    const { normalizedCode } = tokenizeSubjectQuery('cs-301');
    expect(stored.includes(normalizedCode)).toBe(true);
  });

  it('handles empty queries safely', () => {
    expect(tokenizeSubjectQuery('   ')).toEqual({
      rawTerms: [],
      normalizedCode: '',
    });
  });
});
