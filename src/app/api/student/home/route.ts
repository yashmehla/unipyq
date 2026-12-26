import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  hasAdminConsoleRole,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { shouldPromptSemesterUpgrade } from '@/lib/semester-cycle';
import type { SubjectOffering, UserRoleRow } from '@/types/database';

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

  const roleClient = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : supabase;

  const [{ data: profile }, { data: rolesData }] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'full_name, university_id, institute_id, programme_id, scheme_id, current_semester, updated_at'
      )
      .eq('id', user.id)
      .maybeSingle(),
    roleClient.from('user_roles').select('*').eq('user_id', user.id),
  ]);

  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  const isSuperAdmin = hasAdminRole(roles);
  const hasAdminConsole = hasAdminConsoleRole(roles);
  const isMod = hasModeratorOrAdminRole(roles);

  if (isSuperAdmin) {
    return NextResponse.json(
      {
        signedIn: true,
        needsOnboarding: false,
        isSuperAdmin: true,
        hasAdminConsole: true,
        isMod: true,
        fullName: profile?.full_name ?? 'Superadmin',
        subjects: [],
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  if (!profile?.programme_id || !profile?.current_semester) {
    const isPrivileged = hasAdminConsole || isMod;
    return NextResponse.json(
      {
        signedIn: true,
        needsOnboarding: !isPrivileged,
        isSuperAdmin,
        hasAdminConsole,
        isMod,
        fullName:
          profile?.full_name ??
          (isSuperAdmin ? 'Superadmin' : hasAdminConsole ? 'Admin' : null),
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
      .select('slug, duration_semesters')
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
  const progData = progRes.data as
    | { slug?: string; duration_semesters?: number }
    | null;
  const progSlug = progData?.slug;

  const upgradeCheck = shouldPromptSemesterUpgrade({
    currentSemester: profile.current_semester,
    maxSemesters: progData?.duration_semesters,
    answeredCycle: user.user_metadata?.semester_prompt_cycle,
    profileUpdatedAt: (profile as { updated_at?: string | null }).updated_at,
  });

  const subjects = offerings.map((sub) => ({
    id: sub.id,
    subject_code: sub.subject_code,
    subject_name: sub.subject_name,
    href:
      univSlug && instSlug && progSlug
        ? `/test/browse/${univSlug}/${instSlug}/${progSlug}/sem-${profile.current_semester}--${sub.semester_id}/${sub.slug}`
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
      semesterUpgradePrompt: upgradeCheck.shouldPrompt
        ? {
            cycle: upgradeCheck.cycle,
            currentSemester: profile.current_semester,
            nextSemester: upgradeCheck.nextSemester,
          }
        : null,
      browseSemesterHref,
      subjects,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
