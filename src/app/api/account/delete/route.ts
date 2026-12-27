import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';

const deleteSchema = z.object({
  confirmation: z.literal('I confirm'),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Please type "I confirm" to delete your account.' },
      { status: 400 }
    );
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please type "I confirm" to delete your account.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: roles } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json(
      { error: 'Superadmin accounts cannot be deleted via self-service.' },
      { status: 403 }
    );
  }

  // Delete auth user (cascades to profiles, bookmarks, study_progress, user_roles;
  // resources.uploaded_by is ON DELETE SET NULL so academic uploads remain intact)
  const { error } = await admin.auth.admin.deleteUser(user.id);

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    );
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
