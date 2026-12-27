import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';

const mergeSchema = z.object({
  source_offering_id: z.string().uuid(),
  target_canonical_subject_id: z.string().uuid(),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: roles } = await admin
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

  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { source_offering_id, target_canonical_subject_id, notes } = parsed.data;

  const { error: updError } = await admin
    .from('subject_offerings')
    .update({ canonical_subject_id: target_canonical_subject_id })
    .eq('id', source_offering_id);

  if (updError) {
    return NextResponse.json({ error: updError.message }, { status: 400 });
  }

  await admin.from('subject_equivalences').upsert(
    {
      subject_offering_id: source_offering_id,
      canonical_subject_id: target_canonical_subject_id,
      status: 'verified',
      notes: notes || 'Merged via Admin Console',
      created_by: user.id,
    },
    { onConflict: 'subject_offering_id,canonical_subject_id' }
  );

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'admin_merge_subject_equivalence',
    entity_type: 'subject_offering',
    entity_id: source_offering_id,
    metadata: { target_canonical_subject_id, notes: notes ?? null },
  });

  revalidateTag('catalogue');
  revalidateTag('resources');
  return NextResponse.json({ ok: true });
}
