import Link from 'next/link';
import { requireAdminConsole } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPlatformControlsFresh, getInstitutionLogosFresh } from '@/lib/platform-settings';
import { AdminConsole } from '@/features/admin/components/AdminConsole';
import type {
  Institute,
  Programme,
  Scheme,
  Semester,
  SubjectOffering,
  University,
  UserRoleRow,
} from '@/types/database';
import type { User } from '@supabase/supabase-js';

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

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <header className="mb-8 rounded-2xl bg-neutral-950 px-6 py-7 text-white sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          {isSuperAdmin ? 'Site-wide administration' : 'Institute administration'}
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Admin workspace
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-neutral-300">
              {isSuperAdmin
                ? 'Set up institutions, maintain the academic catalogue, and manage platform access.'
                : `Manage catalogue and CR assignments for ${instituteRows
                    .map((institute) => institute.short_name)
                    .join(', ')}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/test/upload"
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Upload Material
            </Link>
            <Link
              href="/test/moderation"
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Moderation Queue
            </Link>
            <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-neutral-100">
              {isSuperAdmin ? 'Superadmin' : 'Institute admin'}
            </span>
          </div>
        </div>
      </header>

      <section
        aria-label="Platform overview"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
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
          <p className="text-xs font-medium text-neutral-500">Active CRs</p>
          <p className="mt-1 text-2xl font-semibold text-neutral-900">
            {activeCrCount ?? 0}
          </p>
        </div>
        {isSuperAdmin && (
          <>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs font-medium text-neutral-500">Open Reports</p>
              <p className="mt-1 text-2xl font-semibold text-red-700">
                {openReportsCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs font-medium text-neutral-500">Expired Sessions</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-900">
                {expiredSessionsCount ?? 0}
              </p>
            </div>
          </>
        )}
      </section>

      <div className="mt-6">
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
        />
      </div>
    </main>
  );
}
