import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  full_name: z.string().trim().min(2).max(100),
});

const deleteUserSchema = z.object({
  user_id: z.string().uuid('Valid user_id required'),
});

async function requireSuperAdminApi() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };

  const admin = createAdminClient();
  const { data: roles } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { user, admin };
}

export async function GET(request: Request) {
  const auth = await requireSuperAdminApi();
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim().toLowerCase();
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const perPage = 50;

  const { data, error } = await auth.admin.auth.admin.listUsers({
    page,
    perPage,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const filtered = (data.users ?? [])
    .filter((u) => !q || (u.email ?? '').toLowerCase().includes(q) || u.id.includes(q))
    .map((u) => ({
      id: u.id,
      email: u.email ?? u.id,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
    }));

  return NextResponse.json({ users: filtered, page });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await auth.admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: error?.message ?? 'Could not create user' },
      { status: 400 }
    );
  }

  await auth.admin.from('audit_logs').insert({
    actor_user_id: auth.user.id,
    action: 'admin_create_user',
    entity_type: 'user',
    entity_id: data.user.id,
    metadata: { email: parsed.data.email },
  });

  return NextResponse.json({
    ok: true,
    user: { id: data.user.id, email: data.user.email ?? parsed.data.email },
  });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminApi();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = deleteUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid user_id' }, { status: 400 });
  }

  if (parsed.data.user_id === auth.user.id) {
    return NextResponse.json(
      { error: 'You cannot delete your own active superadmin account.' },
      { status: 400 }
    );
  }

  const { error } = await auth.admin.auth.admin.deleteUser(parsed.data.user_id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await auth.admin.from('audit_logs').insert({
    actor_user_id: auth.user.id,
    action: 'admin_delete_user',
    entity_type: 'user',
    entity_id: parsed.data.user_id,
  });

  return NextResponse.json({ ok: true });
}
