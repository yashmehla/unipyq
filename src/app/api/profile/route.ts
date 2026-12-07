import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { profileSchema } from '@/features/auth/schemas';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Verify selected catalogue entities exist and belong to the chosen university
  const [{ data: inst }, { data: prog }, { data: scheme }] = await Promise.all([
    supabase
      .from('institutes')
      .select('id, university_id')
      .eq('id', data.institute_id)
      .eq('university_id', data.university_id)
      .maybeSingle(),
    supabase
      .from('programmes')
      .select('id, university_id, duration_semesters')
      .eq('id', data.programme_id)
      .eq('university_id', data.university_id)
      .maybeSingle(),
    supabase
      .from('schemes')
      .select('id, university_id')
      .eq('id', data.scheme_id)
      .eq('university_id', data.university_id)
      .maybeSingle(),
  ]);

  if (!inst || !prog || !scheme) {
    return NextResponse.json(
      { error: 'Invalid university, institute, programme, or scheme selection' },
      { status: 400 }
    );
  }

  if (data.current_semester > prog.duration_semesters) {
    return NextResponse.json(
      { error: 'Selected semester exceeds programme duration' },
      { status: 400 }
    );
  }

  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    full_name: data.full_name,
    university_id: data.university_id,
    institute_id: data.institute_id,
    programme_id: data.programme_id,
    scheme_id: data.scheme_id,
    current_semester: data.current_semester,
    admission_year: data.admission_year,
  });

  if (error) {
    return NextResponse.json(
      { error: 'Failed to save profile' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
