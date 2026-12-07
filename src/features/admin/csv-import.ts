import { z } from 'zod';

export const csvCatalogueRowSchema = z.object({
  university_slug: z.string().trim().min(1, 'university_slug is required'),
  institute_slug: z.string().trim().optional().default(''),
  programme_slug: z.string().trim().min(1, 'programme_slug is required'),
  scheme_code: z.string().trim().min(1, 'scheme_code is required'),
  semester_number: z.coerce
    .number()
    .int()
    .min(1, 'semester_number must be 1..16')
    .max(16, 'semester_number must be 1..16'),
  subject_code: z.string().trim().min(2, 'subject_code is required'),
  subject_name: z.string().trim().min(2, 'subject_name is required'),
  subject_slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'subject_slug must be lowercase alphanumeric/hyphens'),
});

export type CsvCatalogueRow = z.infer<typeof csvCatalogueRowSchema>;

export interface CsvParseResult {
  validRows: { lineNumber: number; data: CsvCatalogueRow }[];
  errors: { lineNumber: number; message: string }[];
}

function splitCsvLine(line: string): string[] {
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
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseAndValidateCatalogueCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [
        {
          lineNumber: 1,
          message: 'CSV must include a header row and at least one data row',
        },
      ],
    };
  }

  const headers = splitCsvLine(lines[0] ?? '');
  const expectedHeaders = [
    'university_slug',
    'institute_slug',
    'programme_slug',
    'scheme_code',
    'semester_number',
    'subject_code',
    'subject_name',
    'subject_slug',
  ];

  const missingHeaders = expectedHeaders.filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    return {
      validRows: [],
      errors: [
        {
          lineNumber: 1,
          message: `Missing required CSV headers: ${missingHeaders.join(', ')}`,
        },
      ],
    };
  }

  const validRows: CsvParseResult['validRows'] = [];
  const errors: CsvParseResult['errors'] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i] ?? '');
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] ?? '';
    });

    const parsed = csvCatalogueRowSchema.safeParse(record);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((iss) => `${iss.path.join('.')}: ${iss.message}`)
        .join('; ');
      errors.push({ lineNumber: i + 1, message: msg });
    } else {
      validRows.push({ lineNumber: i + 1, data: parsed.data });
    }
  }

  return { validRows, errors };
}
