import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';
import type { User } from '@supabase/supabase-js';

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  full_name: z.string().trim().min(2).max(100),
});

const patchUserSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ban'),
    user_id: z.string().uuid('Valid user_id required'),
    duration: z.enum(['24h', '7d', '30d', '876000h']),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('unban'),
    user_id: z.string().uuid('Valid user_id required'),
  }),
  z.object({
    action: z.literal('confirm_email'),
    user_id: z.string().uuid('Valid user_id required'),
  }),
  z.object({
    action: z.literal('generate_recovery'),
    user_id: z.string().uuid('Valid user_id required'),
  }),
]);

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

  let matchedUsers: User[] = [];
  if (q) {
    // Scan up to 10 pages so search finds users beyond the first 50
    for (let p = 1; p <= 10; p += 1) {
      const { data, error } = await auth.admin.auth.admin.listUsers({
        page: p,
        perPage: 200,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      const batch = data.users ?? [];
      for (const u of batch) {
        const emailMatch = (u.email ?? '').toLowerCase().includes(q);
        const idMatch = u.id.toLowerCase().includes(q);
        const nameMatch = String(u.user_metadata?.full_name ?? '')
          .toLowerCase()
          .includes(q);
        if (emailMatch || idMatch || nameMatch) {
          matchedUsers.push(u);
        }
      }
      if (batch.length < 200 || matchedUsers.length >= 100) break;
    }
    matchedUsers = matchedUsers.slice(0, 50);
  } else {
    const { data, error } = await auth.admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    matchedUsers = data.users ?? [];
  }

  const userIds = matchedUsers.map((u) => u.id);
  const [{ data: roleRows }, { data: profileRows }] =
    userIds.length > 0
      ? await Promise.all([
          auth.admin
            .from('user_roles')
            .select('user_id, role, institute_id, semester_number, is_active, valid_until')
            .in('user_id', userIds)
            .eq('is_active', true),
          auth.admin
            .from('profiles')
            .select('id, full_name')
            .in('id', userIds),
        ])
      : [{ data: [] }, { data: [] }];

  const rolesByUser = new Map<string, string[]>();
  for (const r of (roleRows ?? []) as {
    user_id: string;
    role: string;
    institute_id: string | null;
    semester_number: number | null;
    valid_until: string | null;
  }[]) {
    if (r.valid_until && new Date(r.valid_until) <= new Date()) continue;
    const label =
      r.role === 'admin' && !r.institute_id
        ? 'superadmin'
        : r.role === 'admin'
          ? 'inst-admin'
          : r.role === 'cr' && r.semester_number
            ? `cr-sem${r.semester_number}`
            : r.role;
    const list = rolesByUser.get(r.user_id) ?? [];
    list.push(label);
    rolesByUser.set(r.user_id, list);
  }

  const nameByUser = new Map<string, string>();
  for (const p of (profileRows ?? []) as { id: string; full_name: string }[]) {
    if (p.full_name) nameByUser.set(p.id, p.full_name);
  }

  const now = new Date();
  const users = matchedUsers.map((u) => ({
    id: u.id,
    email: u.email ?? u.id,
    full_name:
      nameByUser.get(u.id) ??
      (typeof u.user_metadata?.full_name === 'string'
        ? u.user_metadata.full_name
        : null),
    created_at: u.created_at,
    last_sign_in_at: u.last_sign_in_at ?? null,
    email_confirmed: Boolean(u.email_confirmed_at),
    banned_until:
      u.banned_until && new Date(u.banned_until) > now ? u.banned_until : null,
    roles: rolesByUser.get(u.id) ?? [],
  }));

  return NextResponse.json({ users, page });
}

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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

export async function PATCH(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const auth = await requireSuperAdminApi();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;

  if (d.action === 'ban') {
    if (d.user_id === auth.user.id) {
      return NextResponse.json(
        { error: 'You cannot suspend your own active superadmin account.' },
        { status: 400 }
      );
    }

    const { data: targetRoles } = await auth.admin
      .from('user_roles')
      .select('*')
      .eq('user_id', d.user_id);

    if (hasAdminRole((targetRoles as UserRoleRow[] | null) ?? [])) {
      return NextResponse.json(
        { error: 'Cannot suspend an active Superadmin. Revoke their Superadmin role first.' },
        { status: 409 }
      );
    }

    const { error } = await auth.admin.auth.admin.updateUserById(d.user_id, {
      ban_duration: d.duration,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await auth.admin.from('audit_logs').insert({
      actor_user_id: auth.user.id,
      action: 'admin_ban_user',
      entity_type: 'user',
      entity_id: d.user_id,
      metadata: { duration: d.duration, reason: d.reason || null },
    });

    return NextResponse.json({ ok: true });
  }

  if (d.action === 'unban') {
    const { error } = await auth.admin.auth.admin.updateUserById(d.user_id, {
      ban_duration: 'none',
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await auth.admin.from('audit_logs').insert({
      actor_user_id: auth.user.id,
      action: 'admin_unban_user',
      entity_type: 'user',
      entity_id: d.user_id,
    });

    return NextResponse.json({ ok: true });
  }

  if (d.action === 'confirm_email') {
    const { error } = await auth.admin.auth.admin.updateUserById(d.user_id, {
      email_confirm: true,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await auth.admin.from('audit_logs').insert({
      actor_user_id: auth.user.id,
      action: 'admin_confirm_email',
      entity_type: 'user',
      entity_id: d.user_id,
    });

    return NextResponse.json({ ok: true });
  }

  // generate_recovery
  const { data: userLookup, error: lookupError } =
    await auth.admin.auth.admin.getUserById(d.user_id);
  if (lookupError || !userLookup.user?.email) {
    return NextResponse.json(
      { error: lookupError?.message ?? 'User email not found' },
      { status: 404 }
    );
  }

  const { data: linkData, error: linkError } =
    await auth.admin.auth.admin.generateLink({
      type: 'recovery',
      email: userLookup.user.email,
    });

  if (linkError || !linkData.properties?.action_link) {
    return NextResponse.json(
      { error: linkError?.message ?? 'Could not generate recovery link' },
      { status: 400 }
    );
  }

  await auth.admin.from('audit_logs').insert({
    actor_user_id: auth.user.id,
    action: 'admin_generate_recovery_link',
    entity_type: 'user',
    entity_id: d.user_id,
    metadata: { email: userLookup.user.email },
  });

  return NextResponse.json({
    ok: true,
    recovery_link: linkData.properties.action_link,
  });
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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

  const { data: targetRoles } = await auth.admin
    .from('user_roles')
    .select('*')
    .eq('user_id', parsed.data.user_id);

  if (hasAdminRole((targetRoles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json(
      { error: 'Cannot delete an active Superadmin. Revoke their Superadmin role first.' },
      { status: 409 }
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
