import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const action = (searchParams.get('action') ?? '').trim();
  const entityType = (searchParams.get('entityType') ?? '').trim();
  const format = searchParams.get('format') ?? 'json';
  const limit = Math.min(500, Math.max(10, Number(searchParams.get('limit') ?? '50') || 50));

  let query = admin
    .from('audit_logs')
    .select('id, actor_user_id, action, entity_type, entity_id, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (action) query = query.ilike('action', `%${action}%`);
  if (entityType) query = query.eq('entity_type', entityType);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = data ?? [];
  if (format === 'csv') {
    const header = 'id,created_at,actor_user_id,action,entity_type,entity_id';
    const csvRows = rows.map((r) =>
      [
        r.id,
        r.created_at,
        r.actor_user_id ?? '',
        r.action,
        r.entity_type,
        r.entity_id ?? '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    return new NextResponse([header, ...csvRows].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="unipyq-audit-logs.csv"',
      },
    });
  }

  return NextResponse.json({ logs: rows });
}
