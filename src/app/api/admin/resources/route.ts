import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  canModerateInstitute,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { getStorageProvider } from '@/features/storage';
import { verifySameOrigin } from '@/lib/security/origin';
import type { StorageProviderName, UserRoleRow } from '@/types/database';

const patchResourceSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(['approve', 'reject', 'remove', 'restore']),
  reason: z.string().trim().max(400).optional(),
});

const deleteResourceSchema = z.object({
  id: z.string().uuid(),
});

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: rolesData, error: roleError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleError) {
    return NextResponse.json({ error: 'Could not verify roles' }, { status: 500 });
  }

  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  if (!hasModeratorOrAdminRole(roles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const status = (searchParams.get('status') ?? '').trim();
  const type = (searchParams.get('type') ?? '').trim();
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const perPage = 30;
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  let query = admin
    .from('resources')
    .select(
      'id, title, resource_type, status, subject_code, subject_name, institute_id, exam_year, uploaded_by, created_at',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (q) {
    const safeQ = q.replace(/[,%()]/g, ' ').trim();
    if (safeQ) {
      query = query.or(
        `title.ilike.%${safeQ}%,subject_code.ilike.%${safeQ}%,subject_name.ilike.%${safeQ}%`
      );
    }
  }
  if (status) {
    query = query.eq('status', status);
  }
  if (type) {
    query = query.eq('resource_type', type);
  }

  if (!hasAdminRole(roles)) {
    const allowedInstituteIds = roles
      .filter(
        (r) =>
          (r.role === 'moderator' || r.role === 'admin') &&
          r.institute_id &&
          canModerateInstitute(roles, r.institute_id)
      )
      .map((r) => r.institute_id as string);

    if (allowedInstituteIds.length > 0) {
      query = query.in('institute_id', allowedInstituteIds);
    } else {
      return NextResponse.json({ resources: [], total: 0, page });
    }
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    resources: data ?? [],
    total: count ?? 0,
    page,
    perPage,
  });
}

export async function PATCH(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: rolesData } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((rolesData as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = patchResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  const { id, action, reason } = parsed.data;
  const nowIso = new Date().toISOString();

  const updateFields: Record<string, unknown> = {
    reviewed_by: user.id,
    reviewed_at: nowIso,
    updated_at: nowIso,
  };

  if (action === 'approve' || action === 'restore') {
    updateFields.status = 'approved';
    updateFields.approved_at = nowIso;
    updateFields.rejection_reason = null;
    updateFields.removal_reason = null;
  } else if (action === 'reject') {
    updateFields.status = 'rejected';
    updateFields.rejection_reason = reason || 'Rejected by Superadmin';
  } else if (action === 'remove') {
    updateFields.status = 'removed';
    updateFields.removal_reason = reason || 'Removed by Superadmin';
  }

  const { error } = await admin.from('resources').update(updateFields).eq('id', id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `admin_resource_${action}`,
    entity_type: 'resource',
    entity_id: id,
    metadata: reason ? { reason } : null,
  });

  revalidateTag('resources');
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: rolesData } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((rolesData as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = deleteResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid resource id' }, { status: 400 });
  }

  const { data: existing, error: fetchError } = await admin
    .from('resources')
    .select('id, title, subject_code, storage_provider, storage_key')
    .eq('id', parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
  }

  if (
    existing.storage_provider &&
    existing.storage_key &&
    existing.storage_provider !== 'google_drive'
  ) {
    try {
      const storage = getStorageProvider(
        existing.storage_provider as StorageProviderName
      );
      await storage.deleteObject(existing.storage_key as string, 'private');
    } catch {
      // Storage object may already be removed; continue deleting DB row
    }
  }

  const { error: deleteError } = await admin
    .from('resources')
    .delete()
    .eq('id', parsed.data.id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'admin_delete_resource',
    entity_type: 'resource',
    entity_id: parsed.data.id,
    metadata: {
      title: existing.title,
      subject_code: existing.subject_code,
    },
  });

  revalidateTag('resources');
  return NextResponse.json({ ok: true });
}
