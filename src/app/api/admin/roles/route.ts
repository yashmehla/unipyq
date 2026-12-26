import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
  isRoleActive,
} from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

const assignRoleSchema = z.object({
  user_id: z.string().uuid('Enter a valid user UUID'),
  role: z.enum(['cr', 'moderator', 'admin', 'student']),
  university_id: z.string().uuid().optional().nullable(),
  institute_id: z.string().uuid().optional().nullable(),
  programme_id: z.string().uuid().optional().nullable(),
  semester_number: z.coerce.number().int().min(1).max(16).optional().nullable(),
  valid_until: z.string().optional().nullable(),
});

const revokeRoleSchema = z.object({
  role_id: z.string().uuid(),
});

const updateRoleExpirySchema = z.object({
  role_id: z.string().uuid(),
  valid_until: z.string().nullable(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: roles, error: roleLookupError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleLookupError) {
    return NextResponse.json({ error: 'Could not verify permissions' }, { status: 500 });
  }

  const callerRoles = (roles as UserRoleRow[] | null) ?? [];
  const isSuperAdmin = hasAdminRole(callerRoles);
  const instituteIds = getActiveInstituteAdminScopes(callerRoles)
    .map((role) => role.institute_id)
    .filter((id): id is string => Boolean(id));

  if (!hasAdminConsoleRole(callerRoles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = assignRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const isAdminAppointment = d.role === 'admin';
  if (
    (!isSuperAdmin &&
      (d.role !== 'cr' ||
        !d.institute_id ||
        !instituteIds.includes(d.institute_id))) ||
    (isAdminAppointment && !isSuperAdmin)
  ) {
    return NextResponse.json(
      { error: 'You may only assign CR roles within your institute scope' },
      { status: 403 }
    );
  }

  if (
    d.role !== 'cr' &&
    (d.institute_id || d.university_id || d.programme_id || d.semester_number)
  ) {
    if (
      !(
        d.role === 'admin' &&
        d.institute_id &&
        isSuperAdmin &&
        !d.programme_id &&
        !d.semester_number
      )
    ) {
      return NextResponse.json(
        { error: 'Only CR and institute-admin roles may have an institute scope' },
        { status: 400 }
      );
    }
  }

  let universityId = d.university_id ?? null;
  if (d.institute_id) {
    const { data: institute, error: instituteError } = await admin
      .from('institutes')
      .select('university_id')
      .eq('id', d.institute_id)
      .maybeSingle();
    if (instituteError || !institute) {
      return NextResponse.json({ error: 'Institute not found' }, { status: 400 });
    }
    if (universityId && universityId !== institute.university_id) {
      return NextResponse.json(
        { error: 'Institute does not belong to the selected university' },
        { status: 400 }
      );
    }
    universityId = institute.university_id;
  }

  if (d.programme_id) {
    const { data: programme, error: programmeError } = await admin
      .from('programmes')
      .select('university_id')
      .eq('id', d.programme_id)
      .maybeSingle();
    if (
      programmeError ||
      !programme ||
      (universityId && programme.university_id !== universityId)
    ) {
      return NextResponse.json(
        { error: 'Programme does not match the selected institute' },
        { status: 400 }
      );
    }
  }

  // Prevent duplicate active identical role assignment
  let dupQuery = admin
    .from('user_roles')
    .select('id')
    .eq('user_id', d.user_id)
    .eq('role', d.role)
    .eq('is_active', true);
  dupQuery = d.institute_id
    ? dupQuery.eq('institute_id', d.institute_id)
    : dupQuery.is('institute_id', null);
  dupQuery = d.programme_id
    ? dupQuery.eq('programme_id', d.programme_id)
    : dupQuery.is('programme_id', null);
  dupQuery =
    d.role === 'cr' && d.semester_number
      ? dupQuery.eq('semester_number', d.semester_number)
      : dupQuery.is('semester_number', null);

  const { data: existingDup } = await dupQuery.maybeSingle();
  if (existingDup) {
    return NextResponse.json(
      { error: 'This user already has an identical active role assignment.' },
      { status: 409 }
    );
  }

  const { error } = await admin.from('user_roles').insert({
    user_id: d.user_id,
    role: d.role,
    university_id: universityId,
    institute_id: d.institute_id ?? null,
    programme_id: d.programme_id ?? null,
    semester_number: d.role === 'cr' ? d.semester_number ?? null : null,
    valid_until: d.valid_until || null,
    assigned_by: user.id,
  });

  if (error) {
    return NextResponse.json(
      { error: `Failed to assign role: ${error.message}` },
      { status: 500 }
    );
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'role_assigned',
    entity_type: 'user_role',
    entity_id: d.user_id,
    metadata: {
      role: d.role,
      institute_id: d.institute_id ?? null,
      semester_number: d.role === 'cr' ? d.semester_number ?? null : null,
    },
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Role was assigned but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: roles, error: roleLookupError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleLookupError) {
    return NextResponse.json({ error: 'Could not verify permissions' }, { status: 500 });
  }

  const callerRoles = (roles as UserRoleRow[] | null) ?? [];
  const isSuperAdmin = hasAdminRole(callerRoles);
  const instituteIds = getActiveInstituteAdminScopes(callerRoles)
    .map((role) => role.institute_id)
    .filter((id): id is string => Boolean(id));

  if (!hasAdminConsoleRole(callerRoles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = revokeRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid role_id' }, { status: 400 });
  }

  const { data: targetRole, error: targetLookupError } = await admin
    .from('user_roles')
    .select('*')
    .eq('id', parsed.data.role_id)
    .maybeSingle();

  if (targetLookupError) {
    return NextResponse.json({ error: 'Could not load role assignment' }, { status: 500 });
  }
  if (!targetRole) {
    return NextResponse.json({ error: 'Role assignment not found' }, { status: 404 });
  }

  if (
    !isSuperAdmin &&
    (targetRole.role !== 'cr' ||
      !targetRole.institute_id ||
      !instituteIds.includes(targetRole.institute_id))
  ) {
    return NextResponse.json(
      { error: 'You may only revoke CR roles within your institute scope' },
      { status: 403 }
    );
  }

  if (
    isSuperAdmin &&
    targetRole.role === 'admin' &&
    !targetRole.institute_id &&
    !targetRole.university_id &&
    !targetRole.programme_id &&
    !targetRole.semester_number
  ) {
    const { data: superAdminRows, error: superAdminLookupError } = await admin
      .from('user_roles')
      .select('*')
      .eq('role', 'admin')
      .eq('is_active', true)
      .is('institute_id', null)
      .is('university_id', null)
      .is('programme_id', null)
      .is('semester_number', null);

    if (superAdminLookupError) {
      return NextResponse.json({ error: 'Could not verify Superadmin assignments' }, { status: 500 });
    }
    const activeSuperAdmins = ((superAdminRows as UserRoleRow[] | null) ?? [])
      .filter((role) => isRoleActive(role));
    if (activeSuperAdmins.length <= 1) {
      return NextResponse.json(
        { error: 'Cannot revoke the last active Superadmin' },
        { status: 409 }
      );
    }
  }

  const { error: revokeError } = await admin
    .from('user_roles')
    .update({ is_active: false, valid_until: new Date().toISOString() })
    .eq('id', parsed.data.role_id);

  if (revokeError) {
    return NextResponse.json({ error: 'Failed to revoke role assignment' }, { status: 500 });
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'role_revoked',
    entity_type: 'user_role',
    entity_id: parsed.data.role_id,
    metadata: {
      target_user_id: targetRole.user_id,
      role: targetRole.role,
      institute_id: targetRole.institute_id ?? null,
    },
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Role was revoked but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: roles, error: roleLookupError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleLookupError) {
    return NextResponse.json({ error: 'Could not verify permissions' }, { status: 500 });
  }

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = updateRoleExpirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  const { error } = await admin
    .from('user_roles')
    .update({ valid_until: parsed.data.valid_until || null })
    .eq('id', parsed.data.role_id);

  if (error) {
    return NextResponse.json({ error: 'Failed to update role expiry' }, { status: 500 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'role_expiry_updated',
    entity_type: 'user_role',
    entity_id: parsed.data.role_id,
    metadata: { valid_until: parsed.data.valid_until || null },
  });

  return NextResponse.json({ ok: true });
}
