import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifySameOrigin } from '@/lib/security/origin';

const requestSchema = z.object({
  subject_offering_id: z.string().uuid(),
  subject_code: z.string().trim().min(1).max(40),
  resource_type: z.enum(['pyq', 'note', 'video_link']),
  note: z.string().trim().min(4).max(300),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const admin = createAdminClient();
  const { data: logs, error } = await admin
    .from('audit_logs')
    .select('id, entity_id, metadata, created_at')
    .eq('actor_user_id', user.id)
    .eq('action', 'resource_request')
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json(
      { error: 'Could not load requests' },
      { status: 500 }
    );
  }

  const offeringIds = [
    ...new Set(
      (logs ?? [])
        .map((l) => l.entity_id as string | null)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  let approvedList: {
    subject_offering_id: string;
    resource_type: string;
    approved_at: string | null;
  }[] = [];

  if (offeringIds.length > 0) {
    const { data: resRows } = await admin
      .from('resources')
      .select('subject_offering_id, resource_type, approved_at')
      .eq('status', 'approved')
      .in('subject_offering_id', offeringIds);
    approvedList =
      (resRows as {
        subject_offering_id: string;
        resource_type: string;
        approved_at: string | null;
      }[] | null) ?? [];
  }

  const requests = (logs ?? []).map((log) => {
    const meta = (log.metadata as {
      subject_code?: string;
      resource_type?: string;
      note?: string;
    } | null) ?? {};
    const fulfilled = approvedList.some(
      (r) =>
        r.subject_offering_id === log.entity_id &&
        (!meta.resource_type || r.resource_type === meta.resource_type) &&
        r.approved_at &&
        new Date(r.approved_at) >= new Date(log.created_at)
    );
    return {
      id: log.id as string,
      subject_offering_id: log.entity_id as string | null,
      subject_code: meta.subject_code ?? 'Subject',
      resource_type: meta.resource_type ?? 'pyq',
      note: meta.note ?? '',
      created_at: log.created_at as string,
      fulfilled,
    };
  });

  return NextResponse.json(
    { requests },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to request missing papers or notes.' },
      { status: 401 }
    );
  }

  const rl = await checkRateLimit({
    key: `resource_request:${user.id}`,
    maxRequests: 10,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide details (4 to 300 characters).' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'resource_request',
    entity_type: 'subject_offering',
    entity_id: parsed.data.subject_offering_id,
    metadata: {
      subject_code: parsed.data.subject_code,
      resource_type: parsed.data.resource_type,
      note: parsed.data.note,
    },
  });

  if (error) {
    return NextResponse.json(
      { error: 'Could not submit request.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
