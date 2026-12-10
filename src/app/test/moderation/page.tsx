import { requireModeratorOrAdmin } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ModerationQueue } from '@/features/moderation/components/ModerationQueue';
import type { Resource } from '@/types/database';

const TYPE_PRIORITY: Record<string, number> = {
  pyq: 0,
  note: 1,
  video_link: 2,
};

export default async function ModerationPage() {
  await requireModeratorOrAdmin();
  const admin = createAdminClient();

  const [
    { data: pending, error: pendingError },
    { data: reports, error: reportsError },
    { data: recentlyApproved, error: approvedError },
  ] = await Promise.all([
    admin
      .from('resources')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: true }),
    admin
      .from('resource_reports')
      .select('*')
      .eq('status', 'open')
      .order('created_at', { ascending: true }),
    admin
      .from('resources')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(20),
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
          openReports={reports ?? []}
          recentlyApproved={(recentlyApproved as Resource[] | null) ?? []}
          queueError={queueError || null}
        />
      </div>
    </main>
  );
}
