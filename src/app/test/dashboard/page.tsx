import Link from 'next/link';
import { Bookmark, BookOpen, CheckCircle2, FileText } from 'lucide-react';
import { requireUser } from '@/features/auth/server';
import {
  hasAdminConsoleRole,
  getActiveCrScopes,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { createClient } from '@/lib/supabase/server';
import { AccountControls } from '@/features/student/components/AccountControls';
import type { Resource, SubjectOffering } from '@/types/database';

export default async function StudentDashboardPage() {
  const { user, profile, roles } = await requireUser();
  const isAdmin = hasAdminRole(roles);
  const hasAdminConsole = hasAdminConsoleRole(roles);
  const isMod = hasModeratorOrAdminRole(roles);
  const isCr = getActiveCrScopes(roles).length > 0;
  const supabase = await createClient();

  // Fetch user's private bookmarks and solved checklist
  const [{ data: bookmarkRows }, { data: progressRows }] = await Promise.all([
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

  // Fetch personalised semester subjects & recent uploads if profile is complete
  let semesterSubjects: SubjectOffering[] = [];
  let recentFeed: Resource[] = [];
  let subjectPyqCounts: Record<string, { total: number; solved: number }> = {};

  if (profile?.programme_id && profile?.current_semester) {
    const { data: semRows } = await supabase
      .from('semesters')
      .select('id')
      .eq('programme_id', profile.programme_id)
      .eq('number', profile.current_semester);

    const semIds = ((semRows as { id: string }[] | null) ?? []).map(
      (s) => s.id
    );

    if (semIds.length > 0) {
      const { data: subjects } = await supabase
        .from('subject_offerings')
        .select('*')
        .in('semester_id', semIds)
        .eq('is_active', true)
        .order('subject_code');

      semesterSubjects = (subjects as SubjectOffering[] | null) ?? [];
    }

    const { data: feed } = await supabase
      .from('resources')
      .select('*')
      .eq('status', 'approved')
      .eq('programme_id', profile.programme_id)
      .eq('semester_number', profile.current_semester)
      .order('approved_at', { ascending: false, nullsFirst: false })
      .limit(20);

    recentFeed = (feed as Resource[] | null) ?? [];

    // Compute per-subject PYQ preparation progress
    subjectPyqCounts = semesterSubjects.reduce<
      Record<string, { total: number; solved: number }>
    >((acc, sub) => {
      const pyqs = recentFeed.filter(
        (r) => r.subject_offering_id === sub.id && r.resource_type === 'pyq'
      );
      const solvedCount = pyqs.filter((r) => solvedIds.has(r.id)).length;
      acc[sub.id] = { total: pyqs.length, solved: solvedCount };
      return acc;
    }, {});
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-neutral-900">
              {profile
                ? `Welcome, ${profile.full_name}`
                : hasAdminConsole
                  ? isAdmin
                    ? 'Superadmin Account'
                    : 'Institute Admin Account'
                  : 'Student Dashboard'}
            </h1>
            {isAdmin && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-800">
                Superadmin
              </span>
            )}
            {hasAdminConsole && !isAdmin && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-800">
                Institute Admin
              </span>
            )}
            {isMod && !isAdmin && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-800">
                Moderator
              </span>
            )}
            {isCr && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-amber-800">
                CR
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-neutral-600">
            {profile?.current_semester
              ? `Personalised feed for Semester ${profile.current_semester}`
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

      {!profile && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          You haven&apos;t set your university/course yet.{' '}
          <Link href="/test/onboarding" className="font-semibold underline">
            Complete your academic profile
          </Link>
          .
        </div>
      )}

      {semesterSubjects.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            My Semester {profile?.current_semester} Subjects &amp; Preparation
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {semesterSubjects.map((sub) => {
              const stats = subjectPyqCounts[sub.id] ?? { total: 0, solved: 0 };
              const pct =
                stats.total > 0
                  ? Math.round((stats.solved / stats.total) * 100)
                  : 0;

              return (
                <div
                  key={sub.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4"
                >
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-xs font-medium text-emerald-800">
                    {sub.subject_code}
                  </span>
                  <h3 className="mt-2 font-medium text-neutral-900">
                    {sub.subject_name}
                  </h3>
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>PYQs solved</span>
                      <span>
                        {stats.solved}/{stats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {recentFeed.length > 0 && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <FileText className="h-5 w-5 text-emerald-600" />
            New &amp; Mid-Sem Uploads for Your Semester
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {recentFeed.map((r) => (
              <Link
                key={r.id}
                href={`/test/resources/${r.id}`}
                className="rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium text-emerald-800">
                    {r.subject_code}
                  </span>
                  <span className="uppercase text-neutral-500">
                    {r.pyq_exam_type?.replace('_', '-') ?? r.resource_type}
                  </span>
                </div>
                <p className="mt-1.5 font-medium text-neutral-900">{r.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <Bookmark className="h-5 w-5 text-emerald-600" />
            Saved Bookmarks ({bookmarkedResources.length})
          </h2>
          {bookmarkedResources.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">No bookmarks yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {bookmarkedResources.map((r) => (
                <Link
                  key={r.id}
                  href={`/test/resources/${r.id}`}
                  className="block rounded-xl border border-neutral-200 bg-white p-3.5 text-sm hover:border-emerald-500"
                >
                  <span className="font-mono text-xs text-emerald-700">
                    {r.subject_code}
                  </span>
                  <p className="font-medium text-neutral-900">{r.title}</p>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Solved Checklist ({solvedResources.length})
          </h2>
          {solvedResources.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">
              No resources marked solved yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {solvedResources.map((r) => (
                <Link
                  key={r.id}
                  href={`/test/resources/${r.id}`}
                  className="block rounded-xl border border-neutral-200 bg-white p-3.5 text-sm hover:border-emerald-500"
                >
                  <span className="font-mono text-xs text-emerald-700">
                    {r.subject_code}
                  </span>
                  <p className="font-medium text-neutral-900">{r.title}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
