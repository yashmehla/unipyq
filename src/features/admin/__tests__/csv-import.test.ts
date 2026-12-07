import { describe, expect, it } from 'vitest';
import { parseAndValidateCatalogueCsv } from '../csv-import';

describe('catalogue CSV parser and dry-run validator', () => {
  it('parses valid KUK/JMIT CSV rows cleanly', () => {
    const csv = [
      'university_slug,institute_slug,programme_slug,scheme_code,semester_number,subject_code,subject_name,subject_slug',
      'kurukshetra-university,jmit-radaur,btech-cse,2022,3,PCC-CS305,"Programming in Python",pcc-cs305-python',
    ].join('\n');

    const result = parseAndValidateCatalogueCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.data.subject_code).toBe('PCC-CS305');
    expect(result.validRows[0]?.data.semester_number).toBe(3);
  });

  it('reports line-level validation errors on invalid rows', () => {
    const csv = [
      'university_slug,institute_slug,programme_slug,scheme_code,semester_number,subject_code,subject_name,subject_slug',
      'kurukshetra-university,jmit-radaur,btech-cse,2022,99,PCC-CS305,Python,INVALID SLUG',
    ].join('\n');

    const result = parseAndValidateCatalogueCsv(csv);
    expect(result.validRows).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.lineNumber).toBe(2);
  });
});
