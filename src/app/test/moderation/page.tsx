import { redirect } from 'next/navigation';
import { requireModeratorOrAdmin } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ModerationQueue } from '@/features/moderation/components/ModerationQueue';
import { ResourceManager } from '@/features/moderation/components/ResourceManager';
import { StaffWorkspaceNav } from '@/components/layout/StaffWorkspaceNav';
import {
  canModerateInstitute,
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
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
    .order('created_at', { ascending: true })
    .limit(100);
  let approvedQuery = admin
    .from('resources')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(20);
  let manageableQuery = admin
    .from('resources')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);
  if (!canModerateGlobally) {
    pendingQuery = pendingQuery.in('institute_id', instituteIds);
    approvedQuery = approvedQuery.in('institute_id', instituteIds);
    manageableQuery = manageableQuery.in('institute_id', instituteIds);
  }

  const [
    { data: pending, error: pendingError },
    { data: recentlyApproved, error: approvedError },
    { data: manageableResources, error: resourcesError },
    { data: allOpenReports, error: reportsError },
  ] = await Promise.all([
    pendingQuery,
    approvedQuery,
    manageableQuery,
    admin
      .from('resource_reports')
      .select('*')
      .eq('status', 'open')
      .order('created_at', { ascending: true })
      .limit(100),
  ]);

  const manageableResourceIds = new Set(
    ((manageableResources as Resource[] | null) ?? []).map((resource) => resource.id)
  );
  const visibleReports = canModerateGlobally
    ? (allOpenReports as ReportRow[] | null) ?? []
    : ((allOpenReports as ReportRow[] | null) ?? []).filter((report) =>
        manageableResourceIds.has(report.resource_id)
      );

  const queueError = [
    pendingError ? `Pending submissions: ${pendingError.message}` : null,
    reportsError ? `Open reports: ${reportsError.message}` : null,
    approvedError ? `Recently approved submissions: ${approvedError.message}` : null,
    resourcesError ? `Manageable resources: ${resourcesError.message}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  const sortedPending = ((pending as Resource[] | null) ?? []).sort((a, b) => {
    const pA = TYPE_PRIORITY[a.resource_type] ?? 99;
    const pB = TYPE_PRIORITY[b.resource_type] ?? 99;
    return pA - pB;
  });

  const canAdmin = hasAdminConsoleRole(roles);
  const roleLabel = hasAdminRole(roles)
    ? 'Superadmin'
    : canModerateGlobally
      ? 'Global Moderator'
      : 'Institute Admin';

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <StaffWorkspaceNav
        current="moderation"
        canAdmin={canAdmin}
        canModerate={true}
        canUpload={true}
        roleLabel={roleLabel}
      />
      <h1 className="text-2xl font-semibold text-neutral-900">
        Moderation Queue
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Review pending PYQs, notes, video links, and user reports.
      </p>

      <div className="mt-6">
        <ModerationQueue
          pendingResources={sortedPending}
          openReports={visibleReports}
          recentlyApproved={(recentlyApproved as Resource[] | null) ?? []}
          manageableResources={(manageableResources as Resource[] | null) ?? []}
          queueError={queueError || null}
        />
      </div>
    </main>
  );
}
