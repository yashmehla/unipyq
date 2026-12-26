import Link from 'next/link';
import { requireUser } from '@/features/auth/server';
import {
  hasAdminConsoleRole,
  getActiveCrScopes,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AccountControls } from '@/features/student/components/AccountControls';
import {
  StudentDashboardTabs,
  type DashboardSubjectCard,
} from '@/features/student/components/StudentDashboardTabs';
import type { Resource, SubjectOffering } from '@/types/database';

export default async function StudentDashboardPage() {
  const { user, profile, roles } = await requireUser();
  const isAdmin = hasAdminRole(roles);
  const hasAdminConsole = hasAdminConsoleRole(roles);
  const isMod = hasModeratorOrAdminRole(roles);
  const isCr = getActiveCrScopes(roles).length > 0;

  if (isAdmin) {
    const admin = createAdminClient();
    const [
      { count: approvedResourcesCount },
      { count: pendingResourcesCount },
      { count: openReportsCount },
      { count: activeCrCount },
    ] = await Promise.all([
      admin
        .from('resources')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'approved'),
      admin
        .from('resources')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
      admin
        .from('resource_reports')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open'),
      admin
        .from('user_roles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'cr')
        .eq('is_active', true),
    ]);

    return (
      <main className="animate-page-in mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-neutral-900 sm:text-2xl">
                Superadmin Workspace
              </h1>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-800">
                Superadmin
              </span>
            </div>
            <p className="mt-1 text-sm text-neutral-600">
              Site-wide administration, moderation, and platform security controls.
            </p>
          </div>
          <AccountControls isSuperAdmin />
        </div>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500">Approved Resources</p>
            <p className="mt-1 text-2xl font-semibold text-neutral-900">
              {approvedResourcesCount ?? 0}
            </p>
          </div>
          <Link
            href="/test/moderation"
            className="rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-amber-400"
          >
            <p className="text-xs font-medium text-neutral-500">Pending Review</p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">
              {pendingResourcesCount ?? 0}
            </p>
          </Link>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500">Open Reports</p>
            <p className="mt-1 text-2xl font-semibold text-red-700">
              {openReportsCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500">Active CRs</p>
            <p className="mt-1 text-2xl font-semibold text-neutral-900">
              {activeCrCount ?? 0}
            </p>
          </div>
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/test/admin"
            className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 transition hover:border-emerald-500"
          >
            <p className="text-sm font-semibold text-emerald-950">Admin Console</p>
            <p className="mt-1 text-xs text-emerald-800">
              Manage universities, institutes, roles, users, security &amp; settings.
            </p>
          </Link>
          <Link
            href="/test/moderation"
            className="rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
          >
            <p className="text-sm font-semibold text-neutral-900">Moderation Queue</p>
            <p className="mt-1 text-xs text-neutral-600">
              Review pending uploads and reported materials.
            </p>
          </Link>
          <Link
            href="/test/upload"
            className="rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
          >
            <p className="text-sm font-semibold text-neutral-900">Upload Material</p>
            <p className="mt-1 text-xs text-neutral-600">
              Publish official PYQs, notes, or video links directly.
            </p>
          </Link>
          <Link
            href="/test/browse"
            className="rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
          >
            <p className="text-sm font-semibold text-neutral-900">Browse Catalogue</p>
            <p className="mt-1 text-xs text-neutral-600">
              Inspect public university, institute, and subject pages.
            </p>
          </Link>
        </section>
      </main>
    );
  }

  const supabase = await createClient();

  const hasAcademicProfile = Boolean(
    profile?.programme_id && profile?.current_semester
  );

  let semestersQuery = hasAcademicProfile
    ? supabase
        .from('semesters')
        .select('id')
        .eq('programme_id', profile!.programme_id)
        .eq('number', profile!.current_semester)
    : null;
  if (semestersQuery && profile?.scheme_id) {
    semestersQuery = semestersQuery.eq('scheme_id', profile.scheme_id);
  }

  let resourcesQuery = hasAcademicProfile
    ? supabase
        .from('resources')
        .select('*')
        .eq('status', 'approved')
        .eq('programme_id', profile!.programme_id)
        .eq('semester_number', profile!.current_semester)
        .order('approved_at', { ascending: false, nullsFirst: false })
        .limit(200)
    : null;
  if (resourcesQuery && profile?.institute_id) {
    resourcesQuery = resourcesQuery.or(
      `scope.eq.university,scope.eq.shared,and(scope.eq.institute,institute_id.eq.${profile.institute_id})`
    );
  }

  const [
    { data: bookmarkRows },
    { data: progressRows },
    semestersRes,
    feedRes,
    univRes,
    instRes,
    progRes,
  ] = await Promise.all([
    supabase
      .from('bookmarks')
      .select('resource_id, resource:resources(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('study_progress')
      .select('resource_id, solved_at, resource:resources(*)')
      .eq('user_id', user.id)
      .eq('is_solved', true)
      .order('solved_at', { ascending: false }),
    semestersQuery ?? Promise.resolve({ data: [] }),
    resourcesQuery ?? Promise.resolve({ data: [] }),
    profile?.university_id
      ? supabase
          .from('universities')
          .select('slug')
          .eq('id', profile.university_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    profile?.institute_id
      ? supabase
          .from('institutes')
          .select('slug')
          .eq('id', profile.institute_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    profile?.programme_id
      ? supabase
          .from('programmes')
          .select('slug')
          .eq('id', profile.programme_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const extractResource = (row: { resource?: unknown }): Resource | null => {
    const val = row.resource;
    if (Array.isArray(val)) return (val[0] as Resource | undefined) ?? null;
    return (val as Resource | null | undefined) ?? null;
  };

  const bookmarkedResources = (bookmarkRows ?? [])
    .map(extractResource)
    .filter((r): r is Resource => Boolean(r));

  const solvedResources = (progressRows ?? [])
    .map(extractResource)
    .filter((r): r is Resource => Boolean(r));

  const solvedIds = new Set(solvedResources.map((r) => r.id));

  const semIds = ((semestersRes.data as { id: string }[] | null) ?? []).map(
    (s) => s.id
  );
  let semesterSubjects: SubjectOffering[] = [];
  if (semIds.length > 0) {
    let subQuery = supabase
      .from('subject_offerings')
      .select('*')
      .in('semester_id', semIds)
      .eq('is_active', true)
      .order('subject_code');
    if (profile?.institute_id) {
      subQuery = subQuery.or(
        `institute_id.eq.${profile.institute_id},institute_id.is.null`
      );
    }
    const { data: subjects } = await subQuery;
    semesterSubjects = (subjects as SubjectOffering[] | null) ?? [];
  }

  const allSemResources = (feedRes.data as Resource[] | null) ?? [];
  const recentFeed = allSemResources.slice(0, 20);

  const univSlug = (univRes.data as { slug?: string } | null)?.slug;
  const instSlug = (instRes.data as { slug?: string } | null)?.slug;
  const progSlug = (progRes.data as { slug?: string } | null)?.slug;
  const browseSemesterHref =
    univSlug && instSlug && progSlug && profile?.current_semester
      ? `/test/browse/${univSlug}/${instSlug}/${progSlug}/sem-${profile.current_semester}`
      : null;

  const subjectCards: DashboardSubjectCard[] = semesterSubjects.map((sub) => {
    const studyItems = allSemResources.filter(
      (r) =>
        r.subject_offering_id === sub.id &&
        (r.resource_type === 'pyq' || r.resource_type === 'note')
    );
    const solvedCount = studyItems.filter((r) => solvedIds.has(r.id)).length;
    const href =
      univSlug && instSlug && progSlug && profile?.current_semester
        ? `/test/browse/${univSlug}/${instSlug}/${progSlug}/sem-${profile.current_semester}--${sub.semester_id}/${sub.slug}`
        : `/test/search?q=${encodeURIComponent(sub.subject_code)}`;

    return {
      offering: sub,
      href,
      totalStudyItems: studyItems.length,
      solvedStudyItems: solvedCount,
    };
  });

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-neutral-900 sm:text-2xl">
              {profile
                ? `Welcome, ${profile.full_name}`
                : hasAdminConsole
                  ? isAdmin
                    ? 'Superadmin Account'
                    : 'Institute Admin Account'
                  : 'Student Dashboard'}
            </h1>
            {isAdmin && (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-800">
                Superadmin
              </span>
            )}
            {hasAdminConsole && !isAdmin && (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-800">
                Institute Admin
              </span>
            )}
            {isMod && !isAdmin && (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-800">
                Moderator
              </span>
            )}
            {isCr && (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-amber-800">
                CR
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-neutral-600">
            {profile?.current_semester
              ? `Personalised workspace for Semester ${profile.current_semester}`
              : hasAdminConsole
                ? isAdmin
                  ? 'Signed in with site-wide Superadmin privileges.'
                  : 'Signed in with administration privileges for assigned institutes.'
                : 'Complete your academic profile to unlock your personalised semester feed.'}
          </p>
          {(hasAdminConsole || isMod || isCr) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {hasAdminConsole && (
                <Link
                  href="/test/admin"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  Open Admin Console
                </Link>
              )}
              {isMod && (
                <Link
                  href="/test/moderation"
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                >
                  Open Moderation Queue
                </Link>
              )}
              {(isCr || isMod) && (
                <Link
                  href="/test/upload"
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                >
                  Open Upload Dashboard
                </Link>
              )}
            </div>
          )}
        </div>

        <AccountControls />
      </div>

      {!profile && !hasAdminConsole && !isMod && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          You haven&apos;t set your university/course yet.{' '}
          <Link href="/test/onboarding" className="font-semibold underline">
            Complete your academic profile
          </Link>
          .
        </div>
      )}

      <StudentDashboardTabs
        semesterNumber={profile?.current_semester ?? null}
        subjects={subjectCards}
        recentFeed={recentFeed}
        initialBookmarks={bookmarkedResources}
        solvedResources={solvedResources}
        browseSemesterHref={browseSemesterHref}
      />
    </main>
  );
}
