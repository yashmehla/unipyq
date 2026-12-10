import { redirect } from 'next/navigation';
import { requireModeratorOrAdmin } from '@/features/auth/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ModerationQueue } from '@/features/moderation/components/ModerationQueue';
import {
  canModerateInstitute,
  getActiveInstituteAdminScopes,
} from '@/features/auth/permissions';
import type { Resource } from '@/types/database';

interface ReportRow {
  id: string;
  resource_id: string;
  reason: string;
  details: string;
  reporter_contact_email: string | null;
  status: string;
  created_at: string;
}

const TYPE_PRIORITY: Record<string, number> = {
  pyq: 0,
  note: 1,
  video_link: 2,
};

export default async function ModerationPage() {
  const { roles } = await requireModeratorOrAdmin();
  const admin = createAdminClient();
  const canModerateGlobally = canModerateInstitute(roles, null);
  const instituteIds = getActiveInstituteAdminScopes(roles)
    .map((role) => role.institute_id)
    .filter((id): id is string => Boolean(id));
  if (!canModerateGlobally && instituteIds.length === 0) redirect('/test');

  let pendingQuery = admin
    .from('resources')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  let approvedQuery = admin
    .from('resources')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(20);
  if (!canModerateGlobally) {
    pendingQuery = pendingQuery.in('institute_id', instituteIds);
    approvedQuery = approvedQuery.in('institute_id', instituteIds);
  }

  const [
    { data: pending, error: pendingError },
    { data: recentlyApproved, error: approvedError },
    { data: reports, error: reportsError },
  ] = await Promise.all([
    pendingQuery,
    approvedQuery,
    createClient().then((supabase) =>
      supabase
        .from('resource_reports')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: true })
    ),
  ]);

  const queueError = [
    pendingError ? `Pending submissions: ${pendingError.message}` : null,
    reportsError ? `Open reports: ${reportsError.message}` : null,
    approvedError ? `Recently approved submissions: ${approvedError.message}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  const sortedPending = ((pending as Resource[] | null) ?? []).sort((a, b) => {
    const pA = TYPE_PRIORITY[a.resource_type] ?? 99;
    const pB = TYPE_PRIORITY[b.resource_type] ?? 99;
    return pA - pB;
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-900">
        Moderation Queue
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Review pending PYQs, notes, video links, and user reports.
      </p>

      <div className="mt-6">
        <ModerationQueue
          pendingResources={sortedPending}
          openReports={(reports as ReportRow[] | null) ?? []}
          recentlyApproved={(recentlyApproved as Resource[] | null) ?? []}
          queueError={queueError || null}
        />
      </div>
    </main>
  );
}
