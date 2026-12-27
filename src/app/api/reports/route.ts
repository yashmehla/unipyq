import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifySameOrigin } from '@/lib/security/origin';
import { getStorageProvider } from '@/features/storage';
import {
  canModerateInstitute,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

const createReportSchema = z.object({
  resource_id: z.string().uuid('Invalid resource ID'),
  reason: z.enum([
    'wrong_paper',
    'broken_link',
    'copyright',
    'personal_info',
    'other',
  ]),
  details: z
    .string()
    .trim()
    .min(8, 'Please describe the issue (at least 8 characters)')
    .max(1000),
  reporter_contact_email: z.string().trim().email().optional().or(z.literal('')),
  website: z.string().max(200).optional(),
});

const resolveReportSchema = z.object({
  report_id: z.string().uuid(),
  status: z.enum(['resolved', 'dismissed']),
  resolution_notes: z.string().trim().max(500).optional(),
  remove_resource: z.boolean().default(false),
}).superRefine((value, context) => {
  if (value.remove_resource && value.status !== 'resolved') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['status'],
      message: 'A report must be resolved when removing its resource',
    });
  }
  if (value.remove_resource && !value.resolution_notes) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['resolution_notes'],
      message: 'Provide a reason before removing the resource',
    });
  }
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = await checkRateLimit({
    key: `report:${ip}`,
    maxRequests: 15,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many reports submitted. Please try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Silent honeypot check for automated spam bots
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from('resource_reports').insert({
    resource_id: parsed.data.resource_id,
    reporter_user_id: user?.id ?? null,
    reason: parsed.data.reason,
    details: parsed.data.details,
    reporter_contact_email: parsed.data.reporter_contact_email || null,
  });

  if (error) {
    return NextResponse.json(
      { error: 'Could not submit report' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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

  const parsed = resolveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: report, error: reportLookupError } = await admin
    .from('resource_reports')
    .select('id, resource_id')
    .eq('id', parsed.data.report_id)
    .maybeSingle();

  if (reportLookupError) {
    return NextResponse.json({ error: 'Could not load report' }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const { data: resource, error: resourceLookupError } = await admin
    .from('resources')
    .select('*')
    .eq('id', report.resource_id)
    .maybeSingle();

  if (resourceLookupError) {
    return NextResponse.json({ error: 'Could not load reported resource' }, { status: 500 });
  }
  if (!resource) {
    return NextResponse.json({ error: 'Reported resource not found' }, { status: 404 });
  }
  if (!canModerateInstitute((roles as UserRoleRow[] | null) ?? [], resource.institute_id)) {
    return NextResponse.json(
      { error: 'Forbidden outside your institute scope' },
      { status: 403 }
    );
  }

  if (parsed.data.remove_resource && resource.status !== 'removed') {
    if (
      resource.resource_type !== 'video_link' &&
      resource.storage_key &&
      (resource.status === 'approved' || resource.status === 'pending')
    ) {
      try {
        await getStorageProvider(
          resource.storage_provider ?? undefined
        ).deleteObject(
          resource.storage_key,
          resource.status === 'approved' ? 'public' : 'private'
        );
      } catch (error) {
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? `Resource storage deletion failed: ${error.message}`
                : 'Resource storage deletion failed',
          },
          { status: 502 }
        );
      }
    }

    const { error: resourceUpdateError } = await admin
      .from('resources')
      .update({
        status: 'removed',
        removal_reason: parsed.data.resolution_notes,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', resource.id);
    if (resourceUpdateError) {
      return NextResponse.json(
        { error: 'The file was removed, but the resource record could not be updated' },
        { status: 500 }
      );
    }

    if (resource.status !== 'removed') {
      const { error: removalAuditError } = await admin.from('audit_logs').insert({
        actor_user_id: user.id,
        action: 'resource_remove',
        entity_type: 'resource',
        entity_id: resource.id,
        metadata: { reason: parsed.data.resolution_notes, report_id: report.id },
      });
      if (removalAuditError) {
        return NextResponse.json(
          { error: 'Resource was removed but the audit log could not be recorded' },
          { status: 500 }
        );
      }
    }
  }

  const { error } = await admin
    .from('resource_reports')
    .update({
      status: parsed.data.status,
      resolved_by: user.id,
      resolution_notes: parsed.data.resolution_notes ?? null,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', parsed.data.report_id);

  if (error) {
    return NextResponse.json(
      {
        error: parsed.data.remove_resource
          ? 'Resource was removed, but the report could not be updated'
          : 'Failed to update report',
      },
      { status: 500 }
    );
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `report_${parsed.data.status}`,
    entity_type: 'resource_report',
    entity_id: parsed.data.report_id,
    metadata: { notes: parsed.data.resolution_notes ?? null },
  });

  if (auditError) {
    return NextResponse.json(
      {
        error: parsed.data.remove_resource
          ? 'Resource was removed and the report updated, but the audit log could not be recorded'
          : 'Report was updated but the audit log could not be recorded',
      },
      { status: 500 }
    );
  }

  if (parsed.data.remove_resource) {
    revalidateTag('resources');
  }
  return NextResponse.json({
    ok: true,
    resourceRemoved: parsed.data.remove_resource,
  });
}
