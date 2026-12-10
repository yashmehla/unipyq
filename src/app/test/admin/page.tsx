import { requireAdmin } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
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

export default async function AdminPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: setting },
    { data: roles },
    { data: logs },
    { data: usersPage },
    { data: universities },
    { data: institutes },
    { data: programmes },
    { data: schemes },
    { data: semesters },
    { data: subjectOfferings },
  ] = await Promise.all([
    admin
      .from('platform_settings')
      .select('value')
      .eq('key', 'cr_auto_publish')
      .maybeSingle(),
    admin
      .from('user_roles')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(50),
    admin
      .from('audit_logs')
      .select('id, action, entity_type, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    admin.auth.admin.listUsers({ page: 1, perPage: 100 }),
    admin.from('universities').select('*').order('name'),
    admin.from('institutes').select('*').order('name'),
    admin.from('programmes').select('*').order('name'),
    admin.from('schemes').select('*').order('code', { ascending: false }),
    admin.from('semesters').select('*').order('number'),
    admin
      .from('subject_offerings')
      .select(
        '*, institute:institutes(short_name), programme:programmes(short_name), scheme:schemes(code), semester:semesters(label, number)'
      )
      .order('subject_code')
      .limit(1000),
  ]);

  const autoPublish = (setting?.value as
    | { enabled: boolean; threshold: number }
    | undefined) ?? { enabled: false, threshold: 10 };

  const users = (usersPage?.users ?? []).map((u) => ({
    id: u.id,
    email: u.email ?? u.id,
  }));

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-900">Admin Console</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Manage universities, institutes, courses, CR/moderator roles, CSV
        imports, and audit logs.
      </p>

      <div className="mt-6">
        <AdminConsole
          autoPublishSetting={autoPublish}
          activeRoles={(roles as UserRoleRow[] | null) ?? []}
          auditLogs={logs ?? []}
          users={users}
          universities={(universities as University[] | null) ?? []}
          institutes={(institutes as Institute[] | null) ?? []}
          programmes={(programmes as Programme[] | null) ?? []}
          schemes={(schemes as Scheme[] | null) ?? []}
          semesters={(semesters as Semester[] | null) ?? []}
          subjectOfferings={
            (subjectOfferings as
              | (SubjectOffering & {
                  institute: Pick<Institute, 'short_name'> | null;
                  programme: Pick<Programme, 'short_name'> | null;
                  scheme: Pick<Scheme, 'code'> | null;
                  semester: Pick<Semester, 'label' | 'number'> | null;
                })[]
              | null) ?? []
          }
        />
      </div>
    </main>
  );
}
