export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-

export function isPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC.length) {
    return false;
  }
  return PDF_MAGIC.every((b, idx) => bytes[idx] === b);
}

export function generateRandomStorageKey(
  prefix: 'pending' | 'approved'
): string {
  return `${prefix}/${globalThis.crypto.randomUUID()}.pdf`;
}
