import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  canModerateInstitute,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: rolesData, error: roleError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (roleError) {
    return NextResponse.json({ error: 'Could not verify roles' }, { status: 500 });
  }

  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  if (!hasModeratorOrAdminRole(roles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const status = (searchParams.get('status') ?? '').trim();
  const type = (searchParams.get('type') ?? '').trim();
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const perPage = 30;
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  let query = admin
    .from('resources')
    .select(
      'id, title, resource_type, status, subject_code, subject_name, institute_id, exam_year, created_at',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (q) {
    const safeQ = q.replace(/[,%()]/g, ' ').trim();
    if (safeQ) {
      query = query.or(
        `title.ilike.%${safeQ}%,subject_code.ilike.%${safeQ}%,subject_name.ilike.%${safeQ}%`
      );
    }
  }
  if (status) {
    query = query.eq('status', status);
  }
  if (type) {
    query = query.eq('resource_type', type);
  }

  if (!hasAdminRole(roles)) {
    const allowedInstituteIds = roles
      .filter(
        (r) =>
          (r.role === 'moderator' || r.role === 'admin') &&
          r.institute_id &&
          canModerateInstitute(roles, r.institute_id)
      )
      .map((r) => r.institute_id as string);

    if (allowedInstituteIds.length > 0) {
      query = query.in('institute_id', allowedInstituteIds);
    } else {
      return NextResponse.json({ resources: [], total: 0, page });
    }
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    resources: data ?? [],
    total: count ?? 0,
    page,
    perPage,
  });
}
