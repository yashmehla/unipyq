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

  it('treats code-and-name rows as new subjects without requiring an existing code', () => {
    const result = parseAndValidateSubjectUpdateCsv([
      'subject_code,subject_name',
      'CS-401,Operating Systems',
      'CS-402,Database Systems',
    ].join('\n'));

    expect(result.errors).toHaveLength(0);
    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0]?.data.action).toBe('add');
    expect(result.validRows[0]?.data.current_subject_code).toBeUndefined();
    expect(result.validRows[1]?.data.action).toBe('add');
  });

  it('accepts BOM, alternate headers, semicolon delimiters, and unrelated legacy columns', () => {
    const csv = [
      '\uFEFFUniversity Slug;Subject Code;Subject Name;Subject Slug',
      'kuk;PCC-CS305;Programming in Python;INVALID OLD SLUG',
    ].join('\r\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows[0]?.data.current_subject_code).toBe('PCC-CS305');
    expect(result.validRows[0]?.data.subject_name).toBe('Programming in Python');
  });

  it('uses a valid legacy subject slug when the old CSV has no current-code column', () => {
    const csv = [
      'university_slug,institute_slug,programme_slug,scheme_code,semester_number,subject_code,subject_name,subject_slug',
      'kuk,jmit,btech,2022,3,PCC-CS306,Programming in Python,pcc-cs305-python',
    ].join('\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows[0]?.data.current_subject_code).toBeUndefined();
    expect(result.validRows[0]?.data.subject_code).toBe('PCC-CS306');
    expect(result.validRows[0]?.data.subject_slug).toBe('pcc-cs305-python');
  });

  it('accepts rows without headers in the documented current-code, new-code, name order', () => {
    const result = parseAndValidateSubjectUpdateCsv(
      'PCC-CS305,PCC-CS306,Programming in Python'
    );
    expect(result.errors).toHaveLength(0);
    expect(result.validRows[0]?.data.current_subject_code).toBe('PCC-CS305');
    expect(result.validRows[0]?.data.subject_code).toBe('PCC-CS306');
  });

  it('keeps the existing code when the new-code cell is left blank', () => {
    const result = parseAndValidateSubjectUpdateCsv(
      'current_subject_code,subject_code,subject_name\nPCC-CS305,,Updated subject name'
    );
    expect(result.errors).toHaveLength(0);
    expect(result.validRows[0]?.data.subject_code).toBe('PCC-CS305');
  });

  it('supports explicit add rows while preserving update rows from the downloaded template', () => {
    const csv = [
      'action,subject_offering_id,current_subject_code,subject_code,subject_name',
      'update,11111111-1111-4111-8111-111111111111,PCC-CS305,PCC-CS306,Updated Python',
      'add,,,New subject code,New subject name',
    ].join('\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0]?.data.action).toBe('update');
    expect(result.validRows[0]?.data.subject_offering_id).toBe(
      '11111111-1111-4111-8111-111111111111'
    );
    expect(result.validRows[1]?.data.action).toBe('add');
    expect(result.validRows[1]?.data.subject_code).toBe('New subject code');
  });

  it('prevents duplicate added codes even when punctuation differs', () => {
    const result = parseAndValidateSubjectUpdateCsv([
      'action,subject_code,subject_name',
      'add,CS-401,Operating Systems',
      'add,CS401,Computer Systems',
    ].join('\n'));

    expect(result.validRows).toHaveLength(1);
    expect(result.errors[0]?.message).toContain('more than once');
  });

  it('reports line-level errors, blocks duplicate subjects, and caps noisy error lists', () => {
    const csv = [
      'current_subject_code,subject_code,subject_name',
      'PCC-CS305,PCC-CS305,Programming in Python',
      'PCC-CS305,PCC-CS306,Python Programming',
      ...Array.from({ length: 12 }, (_, index) => `PCC-CS${index + 400},PCC-CS${index + 400},`),
    ].join('\n');

    const result = parseAndValidateSubjectUpdateCsv(csv);
    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toHaveLength(10);
    expect(result.errorCount).toBe(13);
    expect(result.errors[0]?.lineNumber).toBe(3);
  });

  it('explains empty and header-only files', () => {
    const empty = parseAndValidateSubjectUpdateCsv('');
    const headerOnly = parseAndValidateSubjectUpdateCsv(
      'current_subject_code,subject_code,subject_name'
    );
    expect(empty.errors[0]?.message).toContain('CSV is empty');
    expect(headerOnly.errors[0]?.message).toContain('no subject rows');
  });

  it('reports subject-name length limits before import', () => {
    const longName = 'x'.repeat(161);
    const result = parseAndValidateSubjectUpdateCsv(
      `current_subject_code,subject_code,subject_name\nPCC-CS305,PCC-CS305,${longName}`
    );
    expect(result.validRows).toHaveLength(0);
    expect(result.errors[0]?.message).toContain('160 characters or fewer');
  });
});
