import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Constant-time comparison of a user-supplied password against ADMINPASS.
 * Uses SHA-256 digests so timingSafeEqual always compares equal-length buffers.
 */
export function verifyAdminPass(
  candidate: string | undefined | null,
  configuredSecret: string | undefined | null
): boolean {
  if (!candidate || !configuredSecret || configuredSecret.length < 8) {
    return false;
  }

  const a = createHash('sha256').update(candidate).digest();
  const b = createHash('sha256').update(configuredSecret).digest();
  return timingSafeEqual(a, b);
}
