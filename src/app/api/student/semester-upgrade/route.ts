import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getActiveSemesterCycle } from '@/lib/semester-cycle';
import { verifySameOrigin } from '@/lib/security/origin';
import { checkRateLimit } from '@/lib/security/rate-limit';

const upgradeSchema = z.object({
  decision: z.enum(['yes', 'no']),
  cycle: z
    .string()
    .regex(/^\d{4}-(01|07)$/)
    .optional(),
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

  const rl = await checkRateLimit({
    key: `sem_upgrade:${user.id}`,
    maxRequests: 10,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = upgradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  const cycle = parsed.data.cycle ?? getActiveSemesterCycle().cycle;
  let newSemester: number | null = null;

  if (parsed.data.decision === 'yes') {
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('programme_id, current_semester')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr || !profile?.programme_id || !profile.current_semester) {
      return NextResponse.json(
        { error: 'Complete your academic profile first.' },
        { status: 400 }
      );
    }

    const { data: prog } = await supabase
      .from('programmes')
      .select('duration_semesters')
      .eq('id', profile.programme_id)
      .maybeSingle();

    const maxSemesters = prog?.duration_semesters ?? 8;
    if (profile.current_semester >= maxSemesters) {
      return NextResponse.json(
        { error: 'You are already in the final semester of your programme.' },
        { status: 400 }
      );
    }

    newSemester = profile.current_semester + 1;
    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        current_semester: newSemester,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (updateErr) {
      return NextResponse.json(
        { error: 'Failed to update semester' },
        { status: 500 }
      );
    }
  }

  await supabase.auth.updateUser({
    data: { semester_prompt_cycle: cycle },
  });

  return NextResponse.json({
    ok: true,
    cycle,
    newSemester,
  });
}
