import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';

const requestSchema = z.object({
  subject_offering_id: z.string().uuid(),
  subject_code: z.string().trim().min(1).max(40),
  resource_type: z.enum(['pyq', 'note', 'video_link']),
  note: z.string().trim().min(4).max(300),
});

export async function POST(request: Request) {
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
