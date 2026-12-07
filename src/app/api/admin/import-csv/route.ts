import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { parseAndValidateCatalogueCsv } from '@/features/admin/csv-import';
import type { UserRoleRow } from '@/types/database';

const importPayloadSchema = z.object({
  csv: z.string().min(10).max(200_000),
  dryRun: z.boolean().default(true),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: roles } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (!hasAdminRole((roles as UserRoleRow[] | null) ?? [])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = importPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const csvResult = parseAndValidateCatalogueCsv(parsed.data.csv);
  if (csvResult.errors.length > 0 || parsed.data.dryRun) {
    return NextResponse.json({
      dryRun: true,
      validCount: csvResult.validRows.length,
      errors: csvResult.errors,
      preview: csvResult.validRows.slice(0, 10),
    });
  }

  const admin = createAdminClient();
  let insertedCount = 0;
  const resolveErrors: { lineNumber: number; message: string }[] = [];

  for (const row of csvResult.validRows) {
    const d = row.data;
    const { data: univ } = await admin
      .from('universities')
      .select('id')
      .eq('slug', d.university_slug)
      .maybeSingle();

    if (!univ) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Unknown university_slug: ${d.university_slug}`,
      });
      continue;
    }

    let instituteId: string | null = null;
    if (d.institute_slug) {
      const { data: inst } = await admin
        .from('institutes')
        .select('id')
        .eq('university_id', univ.id)
        .eq('slug', d.institute_slug)
        .maybeSingle();
      if (!inst) {
        resolveErrors.push({
          lineNumber: row.lineNumber,
          message: `Unknown institute_slug: ${d.institute_slug}`,
        });
        continue;
      }
      instituteId = inst.id as string;
    }

    const [{ data: prog }, { data: scheme }] = await Promise.all([
      admin
        .from('programmes')
        .select('id')
        .eq('university_id', univ.id)
        .eq('slug', d.programme_slug)
        .maybeSingle(),
      admin
        .from('schemes')
        .select('id')
        .eq('university_id', univ.id)
        .eq('code', d.scheme_code)
        .maybeSingle(),
    ]);

    if (!prog || !scheme) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: 'Unknown programme_slug or scheme_code',
      });
      continue;
    }

    const { data: sem } = await admin
      .from('semesters')
      .select('id')
      .eq('programme_id', prog.id)
      .eq('scheme_id', scheme.id)
      .eq('number', d.semester_number)
      .maybeSingle();

    if (!sem) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Semester ${d.semester_number} not found for programme/scheme`,
      });
      continue;
    }

    const { error } = await admin.from('subject_offerings').upsert(
      {
        university_id: univ.id,
        institute_id: instituteId,
        programme_id: prog.id,
        scheme_id: scheme.id,
        semester_id: sem.id,
        subject_code: d.subject_code,
        subject_name: d.subject_name,
        slug: d.subject_slug,
      },
      { onConflict: 'semester_id,slug' }
    );

    if (error) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: error.message,
      });
    } else {
      insertedCount++;
    }
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'csv_catalogue_import',
    entity_type: 'subject_offering',
    metadata: { insertedCount, errorCount: resolveErrors.length },
  });

  return NextResponse.json({
    dryRun: false,
    insertedCount,
    errors: resolveErrors,
  });
}
