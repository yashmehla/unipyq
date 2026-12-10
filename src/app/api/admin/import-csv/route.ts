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
  if (csvResult.errors.length > 0) {
    return NextResponse.json({
      dryRun: true,
      validCount: csvResult.validRows.length,
      errors: csvResult.errors,
      preview: csvResult.validRows.slice(0, 10),
    });
  }

  const admin = createAdminClient();
  const resolvedRows: {
    lineNumber: number;
    data: (typeof csvResult.validRows)[number]['data'];
    universityId: string;
    instituteId: string | null;
    programmeId: string;
    schemeId: string;
    semesterId: string;
  }[] = [];
  const resolveErrors: { lineNumber: number; message: string }[] = [];

  for (const row of csvResult.validRows) {
    const d = row.data;
    const { data: univ, error: universityError } = await admin
      .from('universities')
      .select('id')
      .eq('slug', d.university_slug)
      .maybeSingle();

    if (universityError) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Could not look up university: ${universityError.message}`,
      });
      continue;
    }
    if (!univ) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Unknown university_slug: ${d.university_slug}`,
      });
      continue;
    }

    let instituteId: string | null = null;
    if (d.institute_slug) {
      const { data: inst, error: instituteError } = await admin
        .from('institutes')
        .select('id')
        .eq('university_id', univ.id)
        .eq('slug', d.institute_slug)
        .maybeSingle();
      if (instituteError) {
        resolveErrors.push({
          lineNumber: row.lineNumber,
          message: `Could not look up institute: ${instituteError.message}`,
        });
        continue;
      }
      if (!inst) {
        resolveErrors.push({
          lineNumber: row.lineNumber,
          message: `Unknown institute_slug: ${d.institute_slug}`,
        });
        continue;
      }
      instituteId = inst.id as string;
    }

    const [
      { data: prog, error: programmeError },
      { data: scheme, error: schemeError },
    ] = await Promise.all([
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

    if (programmeError || schemeError) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Could not look up programme or scheme: ${
          programmeError?.message ?? schemeError?.message
        }`,
      });
      continue;
    }
    if (!prog || !scheme) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: !prog
          ? `Unknown programme_slug: ${d.programme_slug}`
          : `Unknown scheme_code: ${d.scheme_code}`,
      });
      continue;
    }

    const { data: sem, error: semesterError } = await admin
      .from('semesters')
      .select('id')
      .eq('programme_id', prog.id)
      .eq('scheme_id', scheme.id)
      .eq('number', d.semester_number)
      .maybeSingle();

    if (semesterError) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Could not look up semester: ${semesterError.message}`,
      });
      continue;
    }
    if (!sem) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: `Semester ${d.semester_number} not found for ${d.programme_slug} and scheme ${d.scheme_code}`,
      });
      continue;
    }

    resolvedRows.push({
      lineNumber: row.lineNumber,
      data: d,
      universityId: univ.id,
      instituteId,
      programmeId: prog.id,
      schemeId: scheme.id,
      semesterId: sem.id,
    });
  }

  if (parsed.data.dryRun || resolveErrors.length > 0) {
    return NextResponse.json({
      dryRun: true,
      validCount: resolvedRows.length,
      errors: resolveErrors,
      preview: resolvedRows.slice(0, 10).map(({ lineNumber, data }) => ({
        lineNumber,
        data,
      })),
    });
  }

  let insertedCount = 0;
  for (const row of resolvedRows) {
    const { error } = await admin.from('subject_offerings').upsert(
      {
        university_id: row.universityId,
        institute_id: row.instituteId,
        programme_id: row.programmeId,
        scheme_id: row.schemeId,
        semester_id: row.semesterId,
        subject_code: row.data.subject_code,
        subject_name: row.data.subject_name,
        slug: row.data.subject_slug,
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
