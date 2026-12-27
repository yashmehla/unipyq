import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerEnv } from '@/lib/env.server';
import { verifyAdminPass } from '@/lib/security/admin-pass';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getClientIp } from '@/lib/security/client-ip';
import { verifySameOrigin } from '@/lib/security/origin';
import type { User } from '@supabase/supabase-js';

const adminLoginSchema = z.object({
  password: z.string().min(1, 'Password is required').max(256),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);

  const rl = await checkRateLimit({
    key: `admin_login:${ip}`,
    maxRequests: 5,
    windowSeconds: 900,
  });

  if (!rl.allowed) {
    try {
      const admin = createAdminClient();
      await admin.from('audit_logs').insert({
        action: 'superuser_admin_login_blocked',
        entity_type: 'security',
        metadata: { ip },
      });
    } catch {
      // Do not block rate-limit response on audit write error
    }
    return NextResponse.json(
      { error: 'Too many login attempts. Try again in 15 minutes.' },
      { status: 429 }
    );
  }

  const { ADMIN_EMAIL, ADMINPASS } = getServerEnv();
  if (!ADMINPASS || ADMINPASS.length < 8) {
    return NextResponse.json(
      { error: 'Superuser sign-in is unavailable' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Password is required' },
      { status: 400 }
    );
  }

  if (!verifyAdminPass(parsed.data.password, ADMINPASS)) {
    try {
      const admin = createAdminClient();
      await admin.from('audit_logs').insert({
        action: 'superuser_admin_login_failed',
        entity_type: 'security',
        metadata: { ip },
      });
    } catch {
      // Ignore audit write failure on invalid password
    }
    return NextResponse.json(
      { error: 'Invalid password' },
      { status: 401 }
    );
  }

  const admin = createAdminClient();

  // Find or create the superuser auth account (paginate in case >200 users exist)
  let adminUser: User | undefined;
  for (let page = 1; page <= 10; page += 1) {
    const { data: usersPage, error: listError } =
      await admin.auth.admin.listUsers({ page, perPage: 200 });

    if (listError) {
      return NextResponse.json(
        { error: 'Failed to query auth users' },
        { status: 500 }
      );
    }

    adminUser = usersPage.users.find(
      (u) => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
    if (adminUser || usersPage.users.length < 200) break;
  }

  if (adminUser?.banned_until && new Date(adminUser.banned_until) > new Date()) {
    return NextResponse.json(
      { error: 'This account is currently suspended.' },
      { status: 403 }
    );
  }

  if (!adminUser) {
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMINPASS,
        email_confirm: true,
        user_metadata: { full_name: 'UniPYQ Superuser' },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: 'Failed to provision superuser account' },
        { status: 500 }
      );
    }
    adminUser = created.user;
  } else {
    // Keep Supabase auth password synced with ADMINPASS
    await admin.auth.admin.updateUserById(adminUser.id, {
      password: ADMINPASS,
      email_confirm: true,
    });
  }

  // Ensure active admin role exists in public.user_roles
  const { data: existingRole } = await admin
    .from('user_roles')
    .select('id')
    .eq('user_id', adminUser.id)
    .eq('role', 'admin')
    .eq('is_active', true)
    .maybeSingle();

  if (!existingRole) {
    const { error: roleError } = await admin.from('user_roles').insert({
      user_id: adminUser.id,
      role: 'admin',
      is_active: true,
    });
    if (roleError) {
      return NextResponse.json(
        { error: `Failed to assign admin role: ${roleError.message}` },
        { status: 500 }
      );
    }
  }

  // Create real Supabase session cookies for the browser
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password: ADMINPASS,
  });

  if (signInError) {
    return NextResponse.json(
      { error: 'Could not establish session' },
      { status: 500 }
    );
  }

  await admin.from('audit_logs').insert({
    actor_user_id: adminUser.id,
    action: 'superuser_admin_login',
    entity_type: 'user',
    entity_id: adminUser.id,
  });

  return NextResponse.json({ ok: true });
}
