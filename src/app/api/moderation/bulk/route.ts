import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifySameOrigin } from '@/lib/security/origin';
import {
  canModerateInstitute,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { getStorageProvider } from '@/features/storage';
import type { UserRoleRow } from '@/types/database';

const bulkModerationSchema = z.object({
  resource_ids: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(500).optional(),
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

  const admin = createAdminClient();
  const { data: rolesData, error: roleLookupError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleLookupError) {
    return NextResponse.json(
      { error: 'Could not verify permissions' },
      { status: 500 }
    );
  }

  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  if (!hasModeratorOrAdminRole(roles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = bulkModerationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { resource_ids, action, reason } = parsed.data;
  if (action === 'reject' && !reason) {
    return NextResponse.json(
      { error: 'A reason is required for bulk rejection' },
      { status: 400 }
    );
  }

  const { data: resources, error: fetchError } = await admin
    .from('resources')
    .select('*')
    .in('id', resource_ids);

  if (fetchError) {
    return NextResponse.json(
      { error: 'Could not load resources' },
      { status: 500 }
    );
  }

  const now = new Date().toISOString();
  const nextStatus = action === 'approve' ? 'approved' : 'rejected';
  let succeeded = 0;
  const failed: { id: string; error: string }[] = [];

  for (const resource of resources ?? []) {
    if (!canModerateInstitute(roles, resource.institute_id)) {
      failed.push({ id: resource.id, error: 'Forbidden outside institute scope' });
      continue;
    }

    let updatedKey = resource.storage_key as string | null;
    if (resource.resource_type !== 'video_link' && updatedKey) {
      try {
        const storage = getStorageProvider(resource.storage_provider ?? undefined);
        if (action === 'approve' && updatedKey.startsWith('pending/')) {
          const publicKey = updatedKey.replace(/^pending\//, 'approved/');
          await storage.promoteToPublic(updatedKey, publicKey);
          updatedKey = publicKey;
        } else if (action === 'reject') {
          await storage.deleteObject(updatedKey, 'private');
        }
      } catch (error) {
        failed.push({
          id: resource.id,
          error: error instanceof Error ? error.message : 'Storage error',
        });
        continue;
      }
    }

    const { error: updateError } = await admin
      .from('resources')
      .update({
        status: nextStatus,
        storage_key: updatedKey,
        rejection_reason: action === 'reject' ? reason : null,
        removal_reason: null,
        reviewed_by: user.id,
        reviewed_at: now,
        approved_at: action === 'approve' ? now : resource.approved_at,
      })
      .eq('id', resource.id);

    if (updateError) {
      failed.push({ id: resource.id, error: updateError.message });
      continue;
    }

    succeeded += 1;
  }

  if (succeeded > 0) {
    await admin.from('audit_logs').insert({
      actor_user_id: user.id,
      action: `resource_bulk_${action}`,
      entity_type: 'resource',
      entity_id: null,
      metadata: {
        count: succeeded,
        resource_ids,
        reason: reason ?? null,
      },
    });
  }

  revalidateTag('resources');
  return NextResponse.json({
    ok: failed.length === 0,
    succeeded,
    failed,
  });
}
