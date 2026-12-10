import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

const autoPublishSchema = z.object({
  enabled: z.boolean(),
  threshold: z.coerce.number().int().min(1).max(100),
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

  const parsed = autoPublishSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: saveError } = await admin.from('platform_settings').upsert({
    key: 'cr_auto_publish',
    value: parsed.data,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  });

  if (saveError) {
    return NextResponse.json(
      { error: 'Failed to save settings' },
      { status: 500 }
    );
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'update_cr_auto_publish',
    entity_type: 'platform_settings',
    entity_id: 'cr_auto_publish',
    metadata: parsed.data,
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Settings were saved but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
