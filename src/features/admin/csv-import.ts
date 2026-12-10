import { z } from 'zod';

const subjectSlugPattern = /^[a-z0-9-]+$/;
const maxReportedErrors = 10;

export const csvSubjectUpdateSchema = z
  .object({
    current_subject_code: z.string().trim().max(40).optional(),
    subject_code: z.string().trim().min(2, 'Subject code is required').max(40, 'Subject code must be 40 characters or fewer'),
    subject_name: z.string().trim().min(2, 'Subject name is required').max(160, 'Subject name must be 160 characters or fewer'),
    subject_slug: z.string().trim().max(200).optional(),
  })
  .superRefine((row, context) => {
    if (!row.current_subject_code && !row.subject_slug) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['current_subject_code'],
        message: 'Include the current subject code or an existing subject slug to identify the subject',
      });
    }
    if (row.current_subject_code && row.current_subject_code.length < 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['current_subject_code'],
        message: 'Current subject code must be at least 2 characters',
      });
    }
  });

export type CsvSubjectUpdate = z.infer<typeof csvSubjectUpdateSchema>;

export interface CsvParseResult {
  validRows: { lineNumber: number; data: CsvSubjectUpdate }[];
  errors: { lineNumber: number; message: string }[];
  errorCount: number;
}

type SubjectCsvField =
  | 'current_subject_code'
  | 'subject_code'
  | 'subject_name'
  | 'subject_slug';

const headerAliases: Record<string, SubjectCsvField> = {
  current_subject_code: 'current_subject_code',
  current_code: 'current_subject_code',
  old_subject_code: 'current_subject_code',
  existing_subject_code: 'current_subject_code',
  previous_subject_code: 'current_subject_code',
  subject_code: 'subject_code',
  new_subject_code: 'subject_code',
  code: 'subject_code',
  subject_name: 'subject_name',
  new_subject_name: 'subject_name',
  name: 'subject_name',
  subject_slug: 'subject_slug',
  slug: 'subject_slug',
};

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(line: string): string {
  const counts = new Map<string, number>([
    [',', 0],
    [';', 0],
    ['\t', 0],
  ]);
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (ch !== undefined && !inQuotes && counts.has(ch)) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
}

function addError(
  errors: CsvParseResult['errors'],
  lineNumber: number,
  message: string
): number {
  if (errors.length < maxReportedErrors) errors.push({ lineNumber, message });
  return 1;
}

export function parseAndValidateSubjectUpdateCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((text, index) => ({ lineNumber: index + 1, text: text.trim() }))
    .filter((line) => line.text.length > 0);

  if (lines.length === 0) {
    return {
      validRows: [],
      errors: [{ lineNumber: 1, message: 'The CSV is empty. Download the selected subjects or paste subject rows.' }],
      errorCount: 1,
    };
  }

  const delimiter = detectDelimiter(lines[0]?.text ?? '');
  const firstColumns = splitCsvLine(lines[0]?.text ?? '', delimiter);
  const headerFields = firstColumns.map((value) => headerAliases[normalizeHeader(value)]);
  const hasRecognizedHeader = headerFields.some(Boolean);
  const headerIndexes = new Map<SubjectCsvField, number>();
  if (hasRecognizedHeader) {
    headerFields.forEach((field, index) => {
      if (field && !headerIndexes.has(field)) headerIndexes.set(field, index);
    });

    if (!headerIndexes.has('subject_code') && !headerIndexes.has('current_subject_code')) {
      return {
        validRows: [],
        errors: [{
          lineNumber: lines[0]?.lineNumber ?? 1,
          message: 'Could not find a subject-code column. Use “current_subject_code,subject_code,subject_name” or the downloaded CSV.',
        }],
        errorCount: 1,
      };
    }
    if (!headerIndexes.has('subject_name')) {
      return {
        validRows: [],
        errors: [{
          lineNumber: lines[0]?.lineNumber ?? 1,
          message: 'Could not find a subject-name column. Use “current_subject_code,subject_code,subject_name” or the downloaded CSV.',
        }],
        errorCount: 1,
      };
    }
  } else if (firstColumns.length < 2) {
    return {
      validRows: [],
      errors: [{
        lineNumber: lines[0]?.lineNumber ?? 1,
        message: 'CSV headers were not recognized. Download the selected subjects as CSV, or use rows with current code, new code, and name.',
      }],
      errorCount: 1,
    };
  }

  const validRows: CsvParseResult['validRows'] = [];
  const errors: CsvParseResult['errors'] = [];
  let errorCount = 0;
  const seenLookups = new Set<string>();

  const parseRecord = (columns: string[], lineNumber: number) => {
    let rawCurrentCode = '';
    let rawSubjectCode = '';
    let rawSubjectName = '';
    let rawSubjectSlug = '';

    if (hasRecognizedHeader) {
      rawCurrentCode = columns[headerIndexes.get('current_subject_code') ?? -1] ?? '';
      rawSubjectCode = columns[headerIndexes.get('subject_code') ?? -1] ?? '';
      rawSubjectName = columns[headerIndexes.get('subject_name') ?? -1] ?? '';
      rawSubjectSlug = columns[headerIndexes.get('subject_slug') ?? -1] ?? '';
    } else if (firstColumns.length >= 8) {
      rawSubjectCode = columns[5] ?? '';
      rawSubjectName = columns[6] ?? '';
      rawSubjectSlug = columns[7] ?? '';
    } else if (firstColumns.length === 2) {
      rawSubjectCode = columns[0] ?? '';
      rawSubjectName = columns[1] ?? '';
    } else {
      rawCurrentCode = columns[0] ?? '';
      rawSubjectCode = columns[1] ?? '';
      rawSubjectName = columns[2] ?? '';
      rawSubjectSlug = columns[3] ?? '';
    }

    const normalizedSlug = subjectSlugPattern.test(rawSubjectSlug.trim().toLowerCase())
      ? rawSubjectSlug.trim().toLowerCase()
      : '';
    const currentCode = rawCurrentCode.trim() || (!normalizedSlug ? rawSubjectCode.trim() : '');
    const subjectCode = rawSubjectCode.trim() || currentCode;
    const record = {
      ...(currentCode ? { current_subject_code: currentCode } : {}),
      subject_code: subjectCode,
      subject_name: rawSubjectName,
      ...(normalizedSlug ? { subject_slug: normalizedSlug } : {}),
    };
    const parsed = csvSubjectUpdateSchema.safeParse(record);

    if (!parsed.success) {
      errorCount += addError(
        errors,
        lineNumber,
        parsed.error.issues
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('; ')
      );
      return;
    }

    const lookupKey = parsed.data.current_subject_code
      ? `code:${parsed.data.current_subject_code.toLowerCase()}`
      : `slug:${parsed.data.subject_slug?.toLowerCase()}`;
    if (seenLookups.has(lookupKey)) {
      errorCount += addError(errors, lineNumber, 'This subject appears more than once in the CSV');
      return;
    }
    seenLookups.add(lookupKey);
    validRows.push({ lineNumber, data: parsed.data });
  };

  const dataLines = hasRecognizedHeader ? lines.slice(1) : lines;
  if (dataLines.length === 0) {
    return {
      validRows: [],
      errors: [{
        lineNumber: lines[0]?.lineNumber ?? 1,
        message: 'The CSV has headers but no subject rows. Download the selected subjects to get an editable file.',
      }],
      errorCount: 1,
    };
  }

  for (const line of dataLines) {
    parseRecord(splitCsvLine(line.text, delimiter), line.lineNumber);
  }

  if (validRows.length === 0 && errorCount === 0) {
    errorCount += addError(errors, 1, 'No subject rows were found in this CSV.');
  }

  return { validRows, errors, errorCount };
}
