import { describe, expect, it } from 'vitest';
import { parseAndValidateSubjectUpdateCsv } from '../csv-import';

describe('subject update CSV parser', () => {
  it('parses valid subject edits and quoted names', () => {
    const csv = [
      'current_subject_code,subject_code,subject_name',
      'PCC-CS305,PCC-CS305, "Programming in Python, Advanced"',
    ].join('\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.data.current_subject_code).toBe('PCC-CS305');
    expect(result.validRows[0]?.data.subject_name).toBe('Programming in Python, Advanced');
  });

  it('reports line-level errors and prevents editing a code twice in one file', () => {
    const csv = [
      'current_subject_code,subject_code,subject_name',
      'PCC-CS305,PCC-CS305,Programming in Python',
      'PCC-CS305,PCC-CS306,Python Programming',
      'PCC-CS307,,Operating Systems',
    ].join('\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]?.lineNumber).toBe(3);
    expect(result.errors[1]?.lineNumber).toBe(4);
  });

  it('requires a header and at least one subject row', () => {
    const result = parseAndValidateSubjectUpdateCsv(
      'current_subject_code,subject_code,subject_name'
    );
    expect(result.validRows).toHaveLength(0);
    expect(result.errors[0]?.lineNumber).toBe(1);
  });
});
