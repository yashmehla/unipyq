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

const CONNECTOR_WORDS = new Set([
  'and',
  'of',
  'in',
  'for',
  'to',
  'the',
  'with',
  'using',
  'on',
  'a',
  'an',
  'by',
]);

/**
 * Checks if a query like "COA", "DSA", or "DBMS" matches the initials
 * of a subject name (e.g. "Computer Organization and Architecture").
 */
export function matchesSubjectInitials(
  subjectName: string,
  rawQuery: string
): boolean {
  const q = rawQuery.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (q.length < 2 || q.length > 10) return false;

  const words = subjectName
    .split(/[^A-Za-z0-9]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  if (words.length < 2) return false;

  const allInitials = words.map((w) => w[0]!.toUpperCase()).join('');
  const significantInitials = words
    .filter((w) => !CONNECTOR_WORDS.has(w.toLowerCase()))
    .map((w) => w[0]!.toUpperCase())
    .join('');

  return (
    allInitials === q ||
    significantInitials === q ||
    (q.length >= 2 &&
      (significantInitials.startsWith(q) || allInitials.startsWith(q)))
  );
}
