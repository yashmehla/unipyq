/**
 * Normalizes a subject code so queries like "CS301" or "cs 301"
 * match stored codes like "PCC-CS301" or "PCC CS-301".
 */
export function normalizeSubjectCode(rawCode: string): string {
  return rawCode.replace(/[^A-Za-z0-9]+/g, '').toUpperCase();
}

/**
 * Extracts searchable tokens from a subject code or query string.
 */
export function tokenizeSubjectQuery(query: string): {
  rawTerms: string[];
  normalizedCode: string;
} {
  const trimmed = query.trim();
  if (!trimmed) {
    return { rawTerms: [], normalizedCode: '' };
  }
  const rawTerms = trimmed
    .split(/[\s\-_/]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    rawTerms,
    normalizedCode: normalizeSubjectCode(trimmed),
  };
}
