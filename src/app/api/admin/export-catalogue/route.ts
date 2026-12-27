import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { getInstitutionLogosFresh } from '@/lib/platform-settings';
import type { UserRoleRow } from '@/types/database';

export async function GET() {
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

  const [
    { data: universities },
    { data: institutes },
    { data: programmes },
    { data: schemes },
    { data: semesters },
    { data: subjectOfferings },
    institutionLogos,
  ] = await Promise.all([
    admin.from('universities').select('*').order('name'),
    admin.from('institutes').select('*').order('name'),
    admin.from('programmes').select('*').order('name'),
    admin.from('schemes').select('*').order('code'),
    admin.from('semesters').select('*').order('number'),
    admin.from('subject_offerings').select('*').order('subject_code').limit(10000),
    getInstitutionLogosFresh(),
  ]);

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'admin_export_catalogue',
    entity_type: 'catalogue',
    metadata: {
      universities: universities?.length ?? 0,
      institutes: institutes?.length ?? 0,
      subjectOfferings: subjectOfferings?.length ?? 0,
    },
  });

  const snapshot = {
    exported_at: new Date().toISOString(),
    universities: universities ?? [],
    institutes: institutes ?? [],
    programmes: programmes ?? [],
    schemes: schemes ?? [],
    semesters: semesters ?? [],
    subject_offerings: subjectOfferings ?? [],
    institution_logos: institutionLogos,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(snapshot, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="unipyq-catalogue-backup-${stamp}.json"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
