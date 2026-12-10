import { z } from 'zod';

export const csvSubjectUpdateSchema = z.object({
  current_subject_code: z.string().trim().min(2, 'Current subject code is required'),
  subject_code: z.string().trim().min(2, 'New subject code is required'),
  subject_name: z.string().trim().min(2, 'Subject name is required'),
});

export type CsvSubjectUpdate = z.infer<typeof csvSubjectUpdateSchema>;

export interface CsvParseResult {
  validRows: { lineNumber: number; data: CsvSubjectUpdate }[];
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

export function parseAndValidateSubjectUpdateCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [
        {
          lineNumber: 1,
          message: 'CSV needs a header row and at least one subject row',
        },
      ],
    };
  }

  const headers = splitCsvLine(lines[0] ?? '');
  const expectedHeaders = [
    'current_subject_code',
    'subject_code',
    'subject_name',
  ];
  const missingHeaders = expectedHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    return {
      validRows: [],
      errors: [
        {
          lineNumber: 1,
          message: `Missing columns: ${missingHeaders.join(', ')}`,
        },
      ],
    };
  }

  const validRows: CsvParseResult['validRows'] = [];
  const errors: CsvParseResult['errors'] = [];
  const seenCodes = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const columns = splitCsvLine(lines[i] ?? '');
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = columns[index] ?? '';
    });

    const parsed = csvSubjectUpdateSchema.safeParse(record);
    if (!parsed.success) {
      errors.push({
        lineNumber: i + 1,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('; '),
      });
      continue;
    }

    const currentCodeKey = parsed.data.current_subject_code.toLowerCase();
    if (seenCodes.has(currentCodeKey)) {
      errors.push({
        lineNumber: i + 1,
        message: `Duplicate current_subject_code: ${parsed.data.current_subject_code}`,
      });
      continue;
    }
    seenCodes.add(currentCodeKey);
    validRows.push({ lineNumber: i + 1, data: parsed.data });
  }

  return { validRows, errors };
}
