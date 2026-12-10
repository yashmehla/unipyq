import { describe, expect, it } from 'vitest';
import { verifyAdminPass } from '../admin-pass';

describe('verifyAdminPass', () => {
  it('accepts exact matching secret', () => {
    expect(verifyAdminPass('correct-horse-99', 'correct-horse-99')).toBe(true);
  });

  it('rejects mismatched, empty, or too-short secrets', () => {
    expect(verifyAdminPass('wrong-password', 'correct-horse-99')).toBe(false);
    expect(verifyAdminPass('', 'correct-horse-99')).toBe(false);
    expect(verifyAdminPass('short', 'short')).toBe(false);
    expect(verifyAdminPass('anything', undefined)).toBe(false);
  });
});
