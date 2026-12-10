import { requireAdmin } from '@/features/auth/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminConsole } from '@/features/admin/components/AdminConsole';
import type { UserRoleRow } from '@/types/database';

export default async function AdminPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: setting }, { data: roles }, { data: logs }] =
    await Promise.all([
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
    ]);

  const autoPublish = (setting?.value as
    | { enabled: boolean; threshold: number }
    | undefined) ?? { enabled: false, threshold: 10 };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-900">Admin Console</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Manage CR/moderator roles, platform settings, CSV catalogue imports, and
        audit logs.
      </p>

      <div className="mt-6">
        <AdminConsole
          autoPublishSetting={autoPublish}
          activeRoles={(roles as UserRoleRow[] | null) ?? []}
          auditLogs={logs ?? []}
        />
      </div>
    </main>
  );
}
