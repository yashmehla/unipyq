import type { UserRoleRow } from '@/types/database';

export interface UploadScopeTarget {
  instituteId: string | null;
  programmeId: string;
  semesterNumber: number;
}

export function isRoleActive(
  roleRow: Pick<UserRoleRow, 'is_active' | 'valid_from' | 'valid_until'>,
  now: Date = new Date()
): boolean {
  if (!roleRow.is_active) {
    return false;
  }

  const validFrom = new Date(roleRow.valid_from);
  if (Number.isNaN(validFrom.getTime()) || validFrom > now) {
    return false;
  }

  if (roleRow.valid_until !== null) {
    const validUntil = new Date(roleRow.valid_until);
    if (Number.isNaN(validUntil.getTime()) || validUntil <= now) {
      return false;
    }
  }

  return true;
}

export function hasAdminRole(
  roles: UserRoleRow[],
  now: Date = new Date()
): boolean {
  return roles.some(
    (r) =>
      r.role === 'admin' &&
      r.institute_id === null &&
      r.university_id === null &&
      r.programme_id === null &&
      r.semester_number === null &&
      isRoleActive(r, now)
  );
}

export function getActiveInstituteAdminScopes(
  roles: UserRoleRow[],
  now: Date = new Date()
): UserRoleRow[] {
  return roles.filter(
    (r) =>
      r.role === 'admin' &&
      r.institute_id !== null &&
      isRoleActive(r, now)
  );
}

export function hasAdminConsoleRole(
  roles: UserRoleRow[],
  now: Date = new Date()
): boolean {
  return (
    hasAdminRole(roles, now) ||
    getActiveInstituteAdminScopes(roles, now).length > 0
  );
}

export function hasModeratorOrAdminRole(
  roles: UserRoleRow[],
  now: Date = new Date()
): boolean {
  return roles.some(
    (r) =>
      (r.role === 'moderator' || r.role === 'admin') && isRoleActive(r, now)
  );
}

export function canModerateInstitute(
  roles: UserRoleRow[],
  instituteId: string | null,
  now: Date = new Date()
): boolean {
  return roles.some(
    (r) =>
      isRoleActive(r, now) &&
      (r.role === 'moderator' ||
        (r.role === 'admin' &&
          (r.institute_id === null
            ? r.university_id === null &&
              r.programme_id === null &&
              r.semester_number === null
            : r.institute_id === instituteId)))
  );
}

export function getActiveCrScopes(
  roles: UserRoleRow[],
  now: Date = new Date()
): UserRoleRow[] {
  return roles.filter((r) => r.role === 'cr' && isRoleActive(r, now));
}

export function canUploadToScope(
  roles: UserRoleRow[],
  target: UploadScopeTarget,
  now: Date = new Date()
): boolean {
  if (
    hasModeratorRole(roles, now) ||
    hasAdminRole(roles, now) ||
    getActiveInstituteAdminScopes(roles, now).some(
      (r) => r.institute_id === target.instituteId
    )
  ) {
    return true;
  }

  return getActiveCrScopes(roles, now).some((r) => {
    const instituteMatches =
      r.institute_id === null ||
      (target.instituteId !== null && r.institute_id === target.instituteId);
    const programmeMatches =
      r.programme_id === null || r.programme_id === target.programmeId;
    const semesterMatches =
      r.semester_number === null || r.semester_number === target.semesterNumber;

    return instituteMatches && programmeMatches && semesterMatches;
  });
}

function hasModeratorRole(roles: UserRoleRow[], now: Date): boolean {
  return roles.some((r) => r.role === 'moderator' && isRoleActive(r, now));
}
