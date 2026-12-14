import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { SubjectOffering } from '@/types/database';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { signedIn: false },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'full_name, university_id, institute_id, programme_id, scheme_id, current_semester'
    )
    .eq('id', user.id)
    .maybeSingle();

  if (!profile?.programme_id || !profile?.current_semester) {
    return NextResponse.json(
      {
        signedIn: true,
        needsOnboarding: true,
        fullName: profile?.full_name ?? null,
        subjects: [],
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  let semQuery = supabase
    .from('semesters')
    .select('id')
    .eq('programme_id', profile.programme_id)
    .eq('number', profile.current_semester);
  if (profile.scheme_id) {
    semQuery = semQuery.eq('scheme_id', profile.scheme_id);
  }

  const [semRes, univRes, instRes, progRes] = await Promise.all([
    semQuery,
    profile.university_id
      ? supabase
          .from('universities')
          .select('slug')
          .eq('id', profile.university_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    profile.institute_id
      ? supabase
          .from('institutes')
          .select('slug')
          .eq('id', profile.institute_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('programmes')
      .select('slug')
      .eq('id', profile.programme_id)
      .maybeSingle(),
  ]);

  const semIds = ((semRes.data as { id: string }[] | null) ?? []).map((s) => s.id);
  let offerings: SubjectOffering[] = [];
  if (semIds.length > 0) {
    let subQuery = supabase
      .from('subject_offerings')
      .select('*')
      .in('semester_id', semIds)
      .eq('is_active', true)
      .order('subject_code');
    if (profile.institute_id) {
      subQuery = subQuery.or(
        `institute_id.eq.${profile.institute_id},institute_id.is.null`
      );
    }
    const { data } = await subQuery;
    offerings = (data as SubjectOffering[] | null) ?? [];
  }

  const univSlug = (univRes.data as { slug?: string } | null)?.slug;
  const instSlug = (instRes.data as { slug?: string } | null)?.slug;
  const progSlug = (progRes.data as { slug?: string } | null)?.slug;

  const subjects = offerings.map((sub) => ({
    id: sub.id,
    subject_code: sub.subject_code,
    subject_name: sub.subject_name,
    href:
      univSlug && instSlug && progSlug
        ? `/test/browse/${univSlug}/${instSlug}/${progSlug}/sem-${profile.current_semester}/${sub.slug}?sem=${sub.semester_id}`
        : `/test/search?q=${encodeURIComponent(sub.subject_code)}`,
  }));

  const browseSemesterHref =
    univSlug && instSlug && progSlug
      ? `/test/browse/${univSlug}/${instSlug}/${progSlug}/sem-${profile.current_semester}`
      : null;

  return NextResponse.json(
    {
      signedIn: true,
      needsOnboarding: false,
      fullName: profile.full_name,
      semesterNumber: profile.current_semester,
      browseSemesterHref,
      subjects,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
