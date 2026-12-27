import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';

const insightsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('bulk_takedown_user'),
    user_id: z.string().uuid(),
    reason: z.string().trim().min(3).max(300),
  }),
  z.object({
    action: z.literal('dismiss_request'),
    request_id: z.string().uuid(),
  }),
]);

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

export async function GET() {
  const auth = await requireSuperAdminApi();
  if ('error' in auth) return auth.error;

  const [{ data: resourceRows, error: resError }, { data: requestLogs, error: reqError }] =
    await Promise.all([
      auth.admin
        .from('resources')
        .select(
          'id, title, subject_code, subject_offering_id, resource_type, status, storage_provider, file_size_bytes, sha256_hash, google_drive_file_id, youtube_video_id, uploaded_by, approved_at'
        )
        .limit(5000),
      auth.admin
        .from('audit_logs')
        .select('id, actor_user_id, entity_id, metadata, created_at')
        .eq('action', 'resource_request')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

  if (resError || reqError) {
    return NextResponse.json(
      { error: resError?.message ?? reqError?.message ?? 'Failed to load insights' },
      { status: 500 }
    );
  }

  const rows = resourceRows ?? [];
  const statusCounts = { approved: 0, pending: 0, rejected: 0, removed: 0 };
  const storageByProvider = new Map<
    string,
    { provider: string; count: number; bytes: number }
  >();
  const hashMap = new Map<
    string,
    { id: string; title: string; subject_code: string; status: string }[]
  >();
  const uploaderStats = new Map<
    string,
    { user_id: string; approved: number; pending: number; removed: number; total: number }
  >();

  let googleDriveCount = 0;
  let youtubeCount = 0;

  for (const r of rows) {
    const status = r.status as keyof typeof statusCounts;
    if (status in statusCounts) statusCounts[status] += 1;

    if (r.google_drive_file_id) googleDriveCount += 1;
    if (r.youtube_video_id) youtubeCount += 1;

    const providerKey = (r.storage_provider as string | null) ?? (r.youtube_video_id ? 'youtube' : 'unknown');
    const bucket = storageByProvider.get(providerKey) ?? {
      provider: providerKey,
      count: 0,
      bytes: 0,
    };
    bucket.count += 1;
    bucket.bytes += Number(r.file_size_bytes ?? 0);
    storageByProvider.set(providerKey, bucket);

    if (r.sha256_hash) {
      const list = hashMap.get(r.sha256_hash as string) ?? [];
      list.push({
        id: r.id as string,
        title: r.title as string,
        subject_code: r.subject_code as string,
        status: r.status as string,
      });
      hashMap.set(r.sha256_hash as string, list);
    }

    if (r.uploaded_by) {
      const uid = r.uploaded_by as string;
      const entry = uploaderStats.get(uid) ?? {
        user_id: uid,
        approved: 0,
        pending: 0,
        removed: 0,
        total: 0,
      };
      entry.total += 1;
      if (r.status === 'approved') entry.approved += 1;
      else if (r.status === 'pending') entry.pending += 1;
      else if (r.status === 'removed' || r.status === 'rejected') entry.removed += 1;
      uploaderStats.set(uid, entry);
    }
  }

  const duplicates = [...hashMap.entries()]
    .filter(([, items]) => items.length > 1)
    .slice(0, 30)
    .map(([hash, items]) => ({ hash: hash.slice(0, 16), items }));

  const topContributorsRaw = [...uploaderStats.values()]
    .sort((a, b) => b.approved - a.approved || b.total - a.total)
    .slice(0, 20);

  const userIdsToResolve = new Set<string>(topContributorsRaw.map((c) => c.user_id));
  for (const req of requestLogs ?? []) {
    if (req.actor_user_id) userIdsToResolve.add(req.actor_user_id as string);
  }

  const emailByUser = new Map<string, string>();
  if (userIdsToResolve.size > 0) {
    for (let p = 1; p <= 5; p += 1) {
      const { data: usersPage } = await auth.admin.auth.admin.listUsers({
        page: p,
        perPage: 200,
      });
      const batch = usersPage?.users ?? [];
      for (const u of batch) {
        if (userIdsToResolve.has(u.id) && u.email) {
          emailByUser.set(u.id, u.email);
        }
      }
      if (batch.length < 200 || emailByUser.size >= userIdsToResolve.size) break;
    }
  }

  const topContributors = topContributorsRaw.map((c) => ({
    ...c,
    email: emailByUser.get(c.user_id) ?? c.user_id,
  }));

  const studentRequests = (requestLogs ?? [])
    .map((log) => {
      const meta = (log.metadata as {
        subject_code?: string;
        resource_type?: string;
        note?: string;
        status?: string;
      } | null) ?? {};
      if (meta.status === 'dismissed') return null;

      const fulfilled = rows.some(
        (r) =>
          r.status === 'approved' &&
          r.subject_offering_id === log.entity_id &&
          (!meta.resource_type || r.resource_type === meta.resource_type) &&
          r.approved_at &&
          new Date(r.approved_at as string) >= new Date(log.created_at as string)
      );

      return {
        id: log.id as string,
        subject_offering_id: (log.entity_id as string | null) ?? null,
        subject_code: meta.subject_code ?? 'Subject',
        resource_type: meta.resource_type ?? 'pyq',
        note: meta.note ?? '',
        requester_email: log.actor_user_id
          ? emailByUser.get(log.actor_user_id as string) ?? 'Student'
          : 'Student',
        created_at: log.created_at as string,
        fulfilled,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 50);

  return NextResponse.json({
    totalResources: rows.length,
    statusCounts,
    storageByProvider: [...storageByProvider.values()],
    googleDriveCount,
    youtubeCount,
    duplicates,
    topContributors,
    studentRequests,
    truncated: rows.length >= 5000,
  });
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

  const parsed = insightsActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  if (parsed.data.action === 'dismiss_request') {
    const { data: reqRow, error: fetchErr } = await auth.admin
      .from('audit_logs')
      .select('id, metadata')
      .eq('id', parsed.data.request_id)
      .eq('action', 'resource_request')
      .maybeSingle();

    if (fetchErr || !reqRow) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const meta = (reqRow.metadata as Record<string, unknown> | null) ?? {};
    await auth.admin
      .from('audit_logs')
      .update({
        metadata: {
          ...meta,
          status: 'dismissed',
          dismissed_by: auth.user.id,
          dismissed_at: new Date().toISOString(),
        },
      })
      .eq('id', parsed.data.request_id);

    return NextResponse.json({ ok: true });
  }

  // bulk_takedown_user
  const { user_id, reason } = parsed.data;
  if (user_id === auth.user.id) {
    return NextResponse.json(
      { error: 'Cannot bulk takedown your own Superadmin uploads' },
      { status: 400 }
    );
  }

  const { data: targetRoles } = await auth.admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user_id);

  if (hasAdminRole((targetRoles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json(
      { error: 'Cannot bulk takedown an active Superadmin’s uploads' },
      { status: 409 }
    );
  }

  const nowIso = new Date().toISOString();
  const { data: removedRows, error: updateErr } = await auth.admin
    .from('resources')
    .update({
      status: 'removed',
      removal_reason: reason,
      reviewed_by: auth.user.id,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('uploaded_by', user_id)
    .in('status', ['approved', 'pending'])
    .select('id');

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  await auth.admin.from('audit_logs').insert({
    actor_user_id: auth.user.id,
    action: 'admin_bulk_takedown_user',
    entity_type: 'user',
    entity_id: user_id,
    metadata: { reason, removedCount: removedRows?.length ?? 0 },
  });

  revalidateTag('resources');
  return NextResponse.json({
    ok: true,
    removedCount: removedRows?.length ?? 0,
  });
}
