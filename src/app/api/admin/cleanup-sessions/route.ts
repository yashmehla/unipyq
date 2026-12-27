import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { getStorageProvider } from '@/features/storage';
import { verifySameOrigin } from '@/lib/security/origin';
import type { StorageProviderName, UserRoleRow } from '@/types/database';

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: roles } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  const { data: expired, error } = await admin
    .from('resource_upload_sessions')
    .select('id, storage_key, storage_provider')
    .is('consumed_at', null)
    .lt('expires_at', nowIso)
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = expired ?? [];
  let deletedFiles = 0;

  for (const row of rows) {
    try {
      const storage = getStorageProvider(row.storage_provider as StorageProviderName);
      await storage.deleteObject(row.storage_key as string, 'private');
      deletedFiles += 1;
    } catch {
      // File may already be missing; continue cleaning session row
    }
  }

  if (rows.length > 0) {
    await admin
      .from('resource_upload_sessions')
      .delete()
      .in(
        'id',
        rows.map((r) => r.id as string)
      );
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'admin_cleanup_upload_sessions',
    entity_type: 'resource_upload_session',
    metadata: { cleanedSessions: rows.length, deletedFiles },
  });

  return NextResponse.json({
    ok: true,
    cleanedSessions: rows.length,
    deletedFiles,
  });
}
