import Link from 'next/link';
import { requireAdminConsole } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPlatformControlsFresh, getInstitutionLogosFresh } from '@/lib/platform-settings';
import { AdminConsole } from '@/features/admin/components/AdminConsole';
import { AdminSignOutButton } from '@/features/admin/components/AdminSignOutButton';
import type { ModerationReportRow } from '@/features/moderation/components/ModerationQueue';
import type {
  Institute,
  Programme,
  Resource,
  Scheme,
  Semester,
  SubjectOffering,
  University,
  UserRoleRow,
} from '@/types/database';
import type { User } from '@supabase/supabase-js';

const TYPE_PRIORITY: Record<string, number> = {
  pyq: 0,
  note: 1,
  video_link: 2,
};

async function listRecentUsers(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (error) throw new Error(`Could not load users: ${error.message}`);
  return data.users as User[];
}

async function listSubjectOfferings(
  admin: ReturnType<typeof createAdminClient>,
  isSuperAdmin: boolean,
  managedInstituteIds: string[]
) {
  let query = admin
    .from('subject_offerings')
    .select(
      'id, university_id, institute_id, programme_id, scheme_id, semester_id, canonical_subject_id, subject_code, normalized_code, subject_name, slug, is_active, institute:institutes(short_name), programme:programmes(short_name), scheme:schemes(code), semester:semesters(label, number)'
    )
    .order('subject_code')
    .limit(500);
  if (!isSuperAdmin) query = query.in('institute_id', managedInstituteIds);

  const { data, error } = await query;
  if (error) throw new Error(`Could not load subject offerings: ${error.message}`);
  return (
    (data as unknown as
      | (SubjectOffering & {
          institute: Pick<Institute, 'short_name'> | null;
          programme: Pick<Programme, 'short_name'> | null;
          scheme: Pick<Scheme, 'code'> | null;
          semester: Pick<Semester, 'label' | 'number'> | null;
        })[]
      | null) ?? []
  );
}

export default async function AdminPage() {
  const { isSuperAdmin, instituteAdminScopes } = await requireAdminConsole();
  const admin = createAdminClient();
  const managedInstituteIds = instituteAdminScopes
    .map((role) => role.institute_id)
    .filter((id): id is string => Boolean(id));

  let institutesQuery = admin.from('institutes').select('*').order('name');
  if (!isSuperAdmin) institutesQuery = institutesQuery.in('id', managedInstituteIds);
  const { data: institutes, error: institutesError } = await institutesQuery;
  if (institutesError) {
    throw new Error(`Could not load institutes: ${institutesError.message}`);
  }

  const instituteRows = (institutes as Institute[] | null) ?? [];
  const universityIds = [...new Set(instituteRows.map((item) => item.university_id))];

  let universitiesQuery = admin.from('universities').select('*').order('name');
  let programmesQuery = admin.from('programmes').select('*').order('name');
  let schemesQuery = admin
    .from('schemes')
    .select('*')
    .order('code', { ascending: false });
  let rolesQuery = admin
    .from('user_roles')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(500);

  if (!isSuperAdmin) {
    universitiesQuery = universitiesQuery.in('id', universityIds);
    programmesQuery = programmesQuery.in('university_id', universityIds);
    schemesQuery = schemesQuery.in('university_id', universityIds);
    rolesQuery = rolesQuery
      .eq('role', 'cr')
      .in('institute_id', managedInstituteIds);
  }

  const settingsQuery = isSuperAdmin
    ? admin
        .from('platform_settings')
        .select('value')
        .eq('key', 'cr_auto_publish')
        .maybeSingle()
    : Promise.resolve({ data: null, error: null });
  const auditQuery = isSuperAdmin
    ? admin
        .from('audit_logs')
        .select('id, action, entity_type, entity_id, created_at')
        .order('created_at', { ascending: false })
        .limit(30)
    : Promise.resolve({ data: [], error: null });

  const nowIso = new Date().toISOString();
  let approvedCountQuery = admin
    .from('resources')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved');
  let pendingCountQuery = admin
    .from('resources')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  let crCountQuery = admin
    .from('user_roles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'cr')
    .eq('is_active', true);

  if (!isSuperAdmin) {
    approvedCountQuery = approvedCountQuery.in('institute_id', managedInstituteIds);
    pendingCountQuery = pendingCountQuery.in('institute_id', managedInstituteIds);
    crCountQuery = crCountQuery.in('institute_id', managedInstituteIds);
  }

  const openReportsQuery = isSuperAdmin
    ? admin
        .from('resource_reports')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open')
    : Promise.resolve({ count: 0 });
  const expiredSessionsQuery = isSuperAdmin
    ? admin
        .from('resource_upload_sessions')
        .select('id', { count: 'exact', head: true })
        .is('consumed_at', null)
        .lt('expires_at', nowIso)
    : Promise.resolve({ count: 0 });

  let pendingListQuery = admin
    .from('resources')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(100);
  let approvedListQuery = admin
    .from('resources')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(20);
  let manageableListQuery = admin
    .from('resources')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);
  if (!isSuperAdmin) {
    pendingListQuery = pendingListQuery.in('institute_id', managedInstituteIds);
    approvedListQuery = approvedListQuery.in('institute_id', managedInstituteIds);
    manageableListQuery = manageableListQuery.in('institute_id', managedInstituteIds);
  }
  const openReportsListQuery = admin
    .from('resource_reports')
    .select('*')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(100);

  const [
    { data: setting, error: settingError },
    { data: roles, error: rolesError },
    { data: logs, error: logsError },
    { data: universitiesData, error: universitiesQueryError },
    { data: programmesData, error: programmesError },
    { data: schemesData, error: schemesError },
    subjectOfferings,
    { data: profiles, error: profilesError },
    authUsers,
    { count: approvedResourcesCount },
    { count: pendingResourcesCount },
    { count: openReportsCount },
    { count: activeCrCount },
    { count: expiredSessionsCount },
    platformControls,
    institutionLogos,
    { data: pendingResourcesData, error: pendingResourcesError },
    { data: recentlyApprovedData, error: recentlyApprovedError },
    { data: manageableResourcesData, error: manageableResourcesError },
    { data: allOpenReportsData, error: openReportsListError },
  ] = await Promise.all([
    settingsQuery,
    rolesQuery,
    auditQuery,
    universitiesQuery,
    programmesQuery,
    schemesQuery,
    listSubjectOfferings(admin, isSuperAdmin, managedInstituteIds),
    isSuperAdmin
      ? Promise.resolve({ data: [], error: null })
      : admin
          .from('profiles')
          .select('id')
          .in('institute_id', managedInstituteIds),
    listRecentUsers(admin),
    approvedCountQuery,
    pendingCountQuery,
    openReportsQuery,
    crCountQuery,
    expiredSessionsQuery,
    isSuperAdmin ? getPlatformControlsFresh() : Promise.resolve(undefined),
    isSuperAdmin ? getInstitutionLogosFresh() : Promise.resolve({}),
    pendingListQuery,
    approvedListQuery,
    manageableListQuery,
    openReportsListQuery,
  ]);

  const queryError = [
    settingError,
    rolesError,
    logsError,
    universitiesQueryError,
    programmesError,
    schemesError,
    profilesError,
  ].find(Boolean);
  if (queryError) throw new Error(`Could not load admin data: ${queryError.message}`);

  const programmeIds = ((programmesData as Programme[] | null) ?? []).map(
    (programme) => programme.id
  );
  let semestersData: Semester[] = [];
  let semestersError: { message: string } | null = null;
  if (isSuperAdmin || programmeIds.length > 0) {
    let semestersQuery = admin.from('semesters').select('*').order('number');
    if (!isSuperAdmin) {
      semestersQuery = semestersQuery.in('programme_id', programmeIds);
    }
    const result = await semestersQuery;
    semestersData = (result.data as Semester[] | null) ?? [];
    semestersError = result.error;
  }
  if (semestersError) {
    throw new Error(`Could not load semesters: ${semestersError.message}`);
  }

  const profileUserIds = new Set(
    ((profiles as { id: string }[] | null) ?? []).map((profile) => profile.id)
  );
  const users = authUsers
    .filter((user) => isSuperAdmin || profileUserIds.has(user.id))
    .map((user) => ({ id: user.id, email: user.email ?? user.id }));
  const programmes = (programmesData as Programme[] | null) ?? [];
  const autoPublish = (setting?.value as
    | { enabled: boolean; threshold: number }
    | undefined) ?? { enabled: false, threshold: 10 };

  const manageableResources = (manageableResourcesData as Resource[] | null) ?? [];
  const manageableResourceIds = new Set(manageableResources.map((r) => r.id));
  const visibleReports = isSuperAdmin
    ? ((allOpenReportsData as ModerationReportRow[] | null) ?? [])
    : ((allOpenReportsData as ModerationReportRow[] | null) ?? []).filter((report) =>
        manageableResourceIds.has(report.resource_id)
      );
  const queueError = [
    pendingResourcesError ? `Pending submissions: ${pendingResourcesError.message}` : null,
    openReportsListError ? `Open reports: ${openReportsListError.message}` : null,
    recentlyApprovedError ? `Recently approved submissions: ${recentlyApprovedError.message}` : null,
    manageableResourcesError ? `Manageable resources: ${manageableResourcesError.message}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const sortedPending = ((pendingResourcesData as Resource[] | null) ?? []).sort((a, b) => {
    const pA = TYPE_PRIORITY[a.resource_type] ?? 99;
    const pB = TYPE_PRIORITY[b.resource_type] ?? 99;
    return pA - pB;
  });

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-950">
              {isSuperAdmin ? 'Admin' : 'Manage'}
            </h1>
            <span className="rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
              {isSuperAdmin
                ? 'Superadmin'
                : instituteRows.map((i) => i.short_name).join(', ') || 'Institute'}
            </span>
            {isSuperAdmin && platformControls?.maintenance_mode && (
              <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                Maintenance Mode
              </span>
            )}
            {isSuperAdmin && platformControls?.uploads_paused && !platformControls?.maintenance_mode && (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Uploads Paused
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            {isSuperAdmin
              ? 'Institutions, academic catalogue, access control, moderation, security, and settings.'
              : 'Manage your institute’s subjects, CR assignments, uploads, and review queue.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/test/upload"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
          >
            + Upload
          </Link>
          <AdminSignOutButton />
        </div>
      </header>

      <AdminConsole
        isSuperAdmin={isSuperAdmin}
        autoPublishSetting={autoPublish}
        activeRoles={(roles as UserRoleRow[] | null) ?? []}
        auditLogs={logs ?? []}
        users={users}
        universities={(universitiesData as University[] | null) ?? []}
        institutes={instituteRows}
        programmes={programmes}
        schemes={(schemesData as Scheme[] | null) ?? []}
        semesters={semestersData}
        subjectOfferings={subjectOfferings}
        expiredSessionsCount={expiredSessionsCount ?? 0}
        platformControls={platformControls}
        institutionLogos={institutionLogos}
        moderationData={{
          pendingResources: sortedPending,
          openReports: visibleReports,
          recentlyApproved: (recentlyApprovedData as Resource[] | null) ?? [],
          manageableResources,
          queueError: queueError || null,
        }}
        stats={{
          approvedResources: approvedResourcesCount ?? 0,
          pendingResources: pendingResourcesCount ?? 0,
          openReports: openReportsCount ?? 0,
          activeCrs: activeCrCount ?? 0,
          expiredSessions: expiredSessionsCount ?? 0,
        }}
      />
    </main>
  );
}
