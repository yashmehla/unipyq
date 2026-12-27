import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import type { UserRoleRow } from '@/types/database';

const securityActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('purge_rate_limits'),
  }),
  z.object({
    action: z.literal('resolve_report'),
    report_id: z.string().uuid(),
    status: z.enum(['resolved', 'dismissed']),
    remove_resource: z.boolean().default(false),
    notes: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal('handle_institute_request'),
    request_id: z.string().uuid(),
    decision: z.enum(['approve', 'dismiss']),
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

  const securityActions = [
    'superuser_admin_login',
    'superuser_admin_login_failed',
    'superuser_admin_login_blocked',
    'admin_ban_user',
    'admin_unban_user',
    'admin_delete_user',
    'admin_confirm_email',
    'admin_generate_recovery_link',
    'role_assigned',
    'role_revoked',
    'role_expiry_updated',
    'admin_delete_resource',
    'update_platform_controls',
    'admin_purge_rate_limits',
  ];

  const [
    { data: securityEvents, error: eventsError },
    { data: rateLimits, error: rlError },
    { data: openReports, error: reportsError },
    { data: instRequestsRaw },
  ] = await Promise.all([
    auth.admin
      .from('audit_logs')
      .select('id, actor_user_id, action, entity_type, entity_id, metadata, created_at')
      .in('action', securityActions)
      .order('created_at', { ascending: false })
      .limit(40),
    auth.admin
      .from('rate_limits')
      .select('key, window_start, count')
      .order('window_start', { ascending: false })
      .limit(50),
    auth.admin
      .from('resource_reports')
      .select(
        'id, resource_id, reason, details, reporter_contact_email, status, created_at, resource:resources(id, title, subject_code, status)'
      )
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(50),
    auth.admin
      .from('audit_logs')
      .select('id, metadata, created_at')
      .eq('action', 'institute_onboarding_request')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const instituteRequests = (instRequestsRaw ?? []).filter((row) => {
    const meta = row.metadata as { status?: string } | null;
    return !meta?.status || meta.status === 'pending';
  });

  if (eventsError || rlError || reportsError) {
    return NextResponse.json(
      {
        error:
          eventsError?.message ??
          rlError?.message ??
          reportsError?.message ??
          'Failed to load security telemetry',
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    securityEvents: securityEvents ?? [],
    rateLimits: rateLimits ?? [],
    openReports: openReports ?? [],
    instituteRequests,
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

  const parsed = securityActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  if (parsed.data.action === 'purge_rate_limits') {
    const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: deleted, error } = await auth.admin
      .from('rate_limits')
      .delete()
      .lt('window_start', cutoff)
      .select('key');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await auth.admin.from('audit_logs').insert({
      actor_user_id: auth.user.id,
      action: 'admin_purge_rate_limits',
      entity_type: 'rate_limits',
      metadata: { purgedCount: deleted?.length ?? 0 },
    });

    return NextResponse.json({
      ok: true,
      purgedCount: deleted?.length ?? 0,
    });
  }

  if (parsed.data.action === 'handle_institute_request') {
    const { request_id, decision } = parsed.data;
    const { data: reqRow, error: reqFetchErr } = await auth.admin
      .from('audit_logs')
      .select('id, metadata')
      .eq('id', request_id)
      .eq('action', 'institute_onboarding_request')
      .maybeSingle();

    if (reqFetchErr || !reqRow) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const meta = (reqRow.metadata as {
      university_id?: string | null;
      institute_name?: string;
      short_name?: string;
      city?: string | null;
      status?: string;
    } | null) ?? {};

    if (decision === 'approve') {
      if (!meta.university_id || !meta.institute_name || !meta.short_name) {
        return NextResponse.json(
          {
            error:
              'This request has a new/unlisted university. Create the university in Institutions first, then add the institute manually.',
          },
          { status: 400 }
        );
      }

      const baseSlug = meta.short_name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'institute';

      const { error: createInstErr } = await auth.admin
        .from('institutes')
        .insert({
          university_id: meta.university_id,
          name: meta.institute_name,
          short_name: meta.short_name,
          slug: baseSlug,
          city: meta.city || null,
          is_active: true,
        });

      if (createInstErr) {
        return NextResponse.json(
          { error: `Could not create institute: ${createInstErr.message}` },
          { status: 400 }
        );
      }
    }

    await auth.admin
      .from('audit_logs')
      .update({
        metadata: {
          ...meta,
          status: decision === 'approve' ? 'approved' : 'dismissed',
          reviewed_by: auth.user.id,
          reviewed_at: new Date().toISOString(),
        },
      })
      .eq('id', request_id);

    return NextResponse.json({ ok: true });
  }

  const { report_id, status, remove_resource, notes } = parsed.data;
  const { data: report, error: reportFetchError } = await auth.admin
    .from('resource_reports')
    .select('id, resource_id')
    .eq('id', report_id)
    .maybeSingle();

  if (reportFetchError || !report) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const { error: updateReportError } = await auth.admin
    .from('resource_reports')
    .update({
      status,
      resolved_by: auth.user.id,
      resolved_at: nowIso,
      resolution_notes: notes || null,
    })
    .eq('id', report_id);

  if (updateReportError) {
    return NextResponse.json({ error: updateReportError.message }, { status: 500 });
  }

  if (remove_resource && status === 'resolved') {
    await auth.admin
      .from('resources')
      .update({
        status: 'removed',
        removal_reason: notes || 'Removed due to user report',
        reviewed_by: auth.user.id,
        reviewed_at: nowIso,
      })
      .eq('id', report.resource_id);
    revalidateTag('resources');
  }

  await auth.admin.from('audit_logs').insert({
    actor_user_id: auth.user.id,
    action: 'admin_resolve_report',
    entity_type: 'resource_report',
    entity_id: report_id,
    metadata: { status, remove_resource, notes: notes || null },
  });

  return NextResponse.json({ ok: true });
}
