import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getClientIp } from '@/lib/security/client-ip';
import { verifySameOrigin } from '@/lib/security/origin';

const requestSchema = z.object({
  university_id: z.string().uuid().optional().or(z.literal('')),
  university_name: z.string().trim().min(2).max(160).optional().or(z.literal('')),
  institute_name: z.string().trim().min(3, 'Institute name is required').max(200),
  short_name: z.string().trim().min(2, 'Short name is required').max(32),
  city: z.string().trim().max(80).optional().or(z.literal('')),
  requester_name: z.string().trim().min(2, 'Your name is required').max(100),
  requester_email: z.string().trim().email('Valid email is required'),
  designation: z.enum(['cr', 'student_lead', 'faculty', 'admin', 'other']),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  website: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const rl = await checkRateLimit({
    key: `inst_req:${ip}`,
    maxRequests: 5,
    windowSeconds: 3600,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests submitted. Please try again later.' },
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
      { error: 'Please check the form fields.', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Silent honeypot for automated bots
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  if (!parsed.data.university_id && !parsed.data.university_name) {
    return NextResponse.json(
      { error: 'Select a university or enter its name.' },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();
  let resolvedUniversityName = parsed.data.university_name || null;
  if (parsed.data.university_id) {
    const { data: univ } = await admin
      .from('universities')
      .select('name, short_name')
      .eq('id', parsed.data.university_id)
      .maybeSingle();
    if (univ) {
      resolvedUniversityName = `${univ.name} (${univ.short_name})`;
    }
  }

  const { error } = await admin.from('audit_logs').insert({
    actor_user_id: user?.id ?? null,
    action: 'institute_onboarding_request',
    entity_type: 'institute_request',
    metadata: {
      status: 'pending',
      university_id: parsed.data.university_id || null,
      university_name: resolvedUniversityName,
      institute_name: parsed.data.institute_name,
      short_name: parsed.data.short_name,
      city: parsed.data.city || null,
      requester_name: parsed.data.requester_name,
      requester_email: parsed.data.requester_email,
      designation: parsed.data.designation,
      notes: parsed.data.notes || null,
    },
  });

  if (error) {
    return NextResponse.json(
      { error: 'Could not submit onboarding request.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
