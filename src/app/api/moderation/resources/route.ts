import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  canModerateInstitute,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { getStorageProvider } from '@/features/storage';
import type { UserRoleRow } from '@/types/database';

const moderationActionSchema = z.object({
  resource_id: z.string().uuid(),
  action: z.enum(['approve', 'reject', 'remove']),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: roles, error: roleLookupError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleLookupError) {
    return NextResponse.json({ error: 'Could not verify permissions' }, { status: 500 });
  }

  if (!hasModeratorOrAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = moderationActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { resource_id, action, reason } = parsed.data;
  if ((action === 'reject' || action === 'remove') && !reason) {
    return NextResponse.json(
      { error: 'A reason is required for rejection or takedown' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: resource, error: resourceLookupError } = await admin
    .from('resources')
    .select('*')
    .eq('id', resource_id)
    .maybeSingle();

  if (resourceLookupError) {
    return NextResponse.json({ error: 'Could not load resource' }, { status: 500 });
  }
  if (!resource) {
    return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
  }
  if (!canModerateInstitute((roles as UserRoleRow[] | null) ?? [], resource.institute_id)) {
    return NextResponse.json(
      { error: 'Forbidden outside your institute scope' },
      { status: 403 }
    );
  }

  const now = new Date().toISOString();
  let updatedKey = resource.storage_key as string | null;

  if (resource.resource_type !== 'video_link' && updatedKey) {
    try {
      const storage = getStorageProvider();
      if (action === 'approve' && updatedKey.startsWith('pending/')) {
        const publicKey = updatedKey.replace(/^pending\//, 'approved/');
        await storage.promoteToPublic(updatedKey, publicKey);
        updatedKey = publicKey;
      } else if (action === 'reject') {
        await storage.deleteObject(updatedKey, 'private');
      } else if (action === 'remove') {
        const bucketKind =
          resource.status === 'approved' ? 'public' : 'private';
        await storage.deleteObject(updatedKey, bucketKind);
      }
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? `Storage operation failed: ${error.message}`
              : 'Storage operation failed',
        },
        { status: 502 }
      );
    }
  }

  const nextStatus =
    action === 'approve'
      ? 'approved'
      : action === 'reject'
        ? 'rejected'
        : 'removed';

  const { error: updateError } = await admin
    .from('resources')
    .update({
      status: nextStatus,
      storage_key: updatedKey,
      rejection_reason: action === 'reject' ? reason : null,
      removal_reason: action === 'remove' ? reason : null,
      reviewed_by: user.id,
      reviewed_at: now,
      approved_at: action === 'approve' ? now : resource.approved_at,
    })
    .eq('id', resource_id);

  if (updateError) {
    return NextResponse.json(
      { error: 'Failed to update resource' },
      { status: 500 }
    );
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `resource_${action}`,
    entity_type: 'resource',
    entity_id: resource_id,
    metadata: { reason: reason ?? null },
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Resource was updated but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, status: nextStatus });
}
