import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';

const autoPublishSchema = z.object({
  key: z.literal('cr_auto_publish').optional(),
  enabled: z.boolean(),
  threshold: z.coerce.number().int().min(1).max(100),
});

const platformControlsSchema = z.object({
  key: z.literal('platform_controls'),
  uploads_paused: z.boolean(),
  maintenance_mode: z.boolean(),
  announcement_enabled: z.boolean(),
  announcement_text: z.string().trim().max(300),
  announcement_tone: z.enum(['info', 'warning', 'danger']),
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

  const isControls =
    typeof body === 'object' &&
    body !== null &&
    (body as { key?: unknown }).key === 'platform_controls';

  if (isControls) {
    const parsed = platformControlsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const value = {
      uploads_paused: parsed.data.uploads_paused,
      maintenance_mode: parsed.data.maintenance_mode,
      announcement_enabled: parsed.data.announcement_enabled,
      announcement_text: parsed.data.announcement_text,
      announcement_tone: parsed.data.announcement_tone,
    };

    const { error: saveError } = await admin.from('platform_settings').upsert({
      key: 'platform_controls',
      value,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    });

    if (saveError) {
      return NextResponse.json(
        { error: 'Failed to save platform controls' },
        { status: 500 }
      );
    }

    revalidateTag('platform_controls');

    await admin.from('audit_logs').insert({
      actor_user_id: user.id,
      action: 'update_platform_controls',
      entity_type: 'platform_settings',
      entity_id: 'platform_controls',
      metadata: value,
    });

    return NextResponse.json({ ok: true });
  }

  const parsed = autoPublishSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  const value = {
    enabled: parsed.data.enabled,
    threshold: parsed.data.threshold,
  };

  const { error: saveError } = await admin.from('platform_settings').upsert({
    key: 'cr_auto_publish',
    value,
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
    metadata: value,
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Settings were saved but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
