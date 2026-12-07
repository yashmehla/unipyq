import { describe, expect, it } from 'vitest';
import type { UserRoleRow } from '@/types/database';
import {
  canUploadToScope,
  hasAdminRole,
  hasModeratorOrAdminRole,
  isRoleActive,
} from '../permissions';

const now = new Date('2026-12-07T10:00:00Z');

const baseCrRole: UserRoleRow = {
  id: 'role-1',
  user_id: 'user-1',
  role: 'cr',
  university_id: 'univ-kuk',
  institute_id: 'inst-jmit',
  programme_id: 'prog-cse',
  semester_number: 3,
  valid_from: '2026-01-01T00:00:00Z',
  valid_until: '2027-06-30T00:00:00Z',
  is_active: true,
};

describe('auth permissions and CR scoping', () => {
  it('allows active CR to upload within their exact institute, programme, and semester', () => {
    expect(
      canUploadToScope(
        [baseCrRole],
        {
          instituteId: 'inst-jmit',
          programmeId: 'prog-cse',
          semesterNumber: 3,
        },
        now
      )
    ).toBe(true);
  });

  it('denies CR upload for a different institute, programme, or semester', () => {
    expect(
      canUploadToScope(
        [baseCrRole],
        {
          instituteId: 'inst-other',
          programmeId: 'prog-cse',
          semesterNumber: 3,
        },
        now
      )
    ).toBe(false);

    expect(
      canUploadToScope(
        [baseCrRole],
        {
          instituteId: 'inst-jmit',
          programmeId: 'prog-ece',
          semesterNumber: 3,
        },
        now
      )
    ).toBe(false);

    expect(
      canUploadToScope(
        [baseCrRole],
        {
          instituteId: 'inst-jmit',
          programmeId: 'prog-cse',
          semesterNumber: 5,
        },
        now
      )
    ).toBe(false);
  });

  it('denies expired or deactivated CR roles', () => {
    const expired: UserRoleRow = {
      ...baseCrRole,
      valid_until: '2026-12-01T00:00:00Z',
    };
    const deactivated: UserRoleRow = {
      ...baseCrRole,
      is_active: false,
    };

    expect(isRoleActive(expired, now)).toBe(false);
    expect(isRoleActive(deactivated, now)).toBe(false);
    expect(
      canUploadToScope(
        [expired, deactivated],
        {
          instituteId: 'inst-jmit',
          programmeId: 'prog-cse',
          semesterNumber: 3,
        },
        now
      )
    ).toBe(false);
  });

  it('allows active moderator or admin across all scopes', () => {
    const modRole: UserRoleRow = {
      ...baseCrRole,
      role: 'moderator',
      institute_id: null,
      programme_id: null,
      semester_number: null,
    };
    expect(hasModeratorOrAdminRole([modRole], now)).toBe(true);
    expect(hasAdminRole([modRole], now)).toBe(false);
    expect(
      canUploadToScope(
        [modRole],
        {
          instituteId: 'inst-other',
          programmeId: 'prog-other',
          semesterNumber: 7,
        },
        now
      )
    ).toBe(true);
  });
});
