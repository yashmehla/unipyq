import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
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

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: roles } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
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
  const admin = createAdminClient();
  const { error } = await admin.from('user_roles').insert({
    user_id: d.user_id,
    role: d.role,
    university_id: d.university_id ?? null,
    institute_id: d.institute_id ?? null,
    programme_id: d.programme_id ?? null,
    semester_number: d.semester_number ?? null,
    valid_until: d.valid_until || null,
    assigned_by: user.id,
  });

  if (error) {
    return NextResponse.json(
      { error: 'Failed to assign role' },
      { status: 500 }
    );
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'role_assigned',
    entity_type: 'user_role',
    entity_id: d.user_id,
    metadata: { role: d.role, semester_number: d.semester_number ?? null },
  });

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: roles } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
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

  const admin = createAdminClient();
  await admin
    .from('user_roles')
    .update({ is_active: false, valid_until: new Date().toISOString() })
    .eq('id', parsed.data.role_id);

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'role_revoked',
    entity_type: 'user_role',
    entity_id: parsed.data.role_id,
  });

  return NextResponse.json({ ok: true });
}
