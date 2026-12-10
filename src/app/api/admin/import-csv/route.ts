import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import {
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
} from '@/features/auth/permissions';
import { parseAndValidateSubjectUpdateCsv } from '@/features/admin/csv-import';
import type { UserRoleRow } from '@/types/database';

const importPayloadSchema = z.object({
  csv: z.string().min(10).max(500_000),
  dryRun: z.boolean().default(true),
  university_id: z.string().uuid(),
  institute_id: z.string().uuid().nullable(),
  programme_id: z.string().uuid(),
  scheme_id: z.string().uuid(),
  semester_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: roles, error: roleError } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_active', true);
  if (roleError) {
    return NextResponse.json({ error: 'Could not verify admin permissions' }, { status: 500 });
  }

  const callerRoles = (roles as UserRoleRow[] | null) ?? [];
  if (!hasAdminConsoleRole(callerRoles)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const isSuperAdmin = hasAdminRole(callerRoles);
  const instituteIds = getActiveInstituteAdminScopes(callerRoles)
    .map((role) => role.institute_id)
    .filter((id): id is string => Boolean(id));

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = importPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Select a complete catalogue context and provide a valid CSV' },
      { status: 400 }
    );
  }
  const context = parsed.data;
  if (!context.institute_id && !isSuperAdmin) {
    return NextResponse.json(
      { error: 'Institute Admins must select one of their assigned institutes' },
      { status: 403 }
    );
  }
  if (
    context.institute_id &&
    !isSuperAdmin &&
    !instituteIds.includes(context.institute_id)
  ) {
    return NextResponse.json({ error: 'Forbidden outside your institute scope' }, { status: 403 });
  }

  const [universityResult, instituteResult, programmeResult, schemeResult, semesterResult] =
    await Promise.all([
      admin.from('universities').select('id').eq('id', context.university_id).maybeSingle(),
      context.institute_id
        ? admin
            .from('institutes')
            .select('id, university_id')
            .eq('id', context.institute_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      admin
        .from('programmes')
        .select('id, university_id')
        .eq('id', context.programme_id)
        .maybeSingle(),
      admin
        .from('schemes')
        .select('id, university_id')
        .eq('id', context.scheme_id)
        .maybeSingle(),
      admin
        .from('semesters')
        .select('id, programme_id, scheme_id')
        .eq('id', context.semester_id)
        .maybeSingle(),
    ]);

  if (
    universityResult.error ||
    instituteResult.error ||
    programmeResult.error ||
    schemeResult.error ||
    semesterResult.error
  ) {
    return NextResponse.json({ error: 'Could not verify the selected catalogue context' }, { status: 500 });
  }
  if (
    !universityResult.data ||
    (context.institute_id &&
      (!instituteResult.data ||
        instituteResult.data.university_id !== context.university_id)) ||
    !programmeResult.data ||
    programmeResult.data.university_id !== context.university_id ||
    !schemeResult.data ||
    schemeResult.data.university_id !== context.university_id ||
    !semesterResult.data ||
    semesterResult.data.programme_id !== context.programme_id ||
    semesterResult.data.scheme_id !== context.scheme_id
  ) {
    return NextResponse.json(
      { error: 'The selected university, institute, programme, scheme, and semester do not match' },
      { status: 400 }
    );
  }

  const csvResult = parseAndValidateSubjectUpdateCsv(context.csv);
  if (csvResult.validRows.length > 1000) {
    return NextResponse.json({ error: 'Bulk edits are limited to 1,000 subjects per file' }, { status: 400 });
  }
  if (csvResult.errors.length > 0) {
    return NextResponse.json({
      dryRun: true,
      validCount: csvResult.validRows.length,
      errors: csvResult.errors,
      errorCount: csvResult.errorCount,
      preview: csvResult.validRows.slice(0, 10),
    });
  }

  const resolvedRows: {
    lineNumber: number;
    offeringId: string;
    canonicalSubjectId: string | null;
    data: (typeof csvResult.validRows)[number]['data'];
  }[] = [];
  const resolveErrors: { lineNumber: number; message: string }[] = [];

  for (const row of csvResult.validRows) {
    let offeringQuery = admin
      .from('subject_offerings')
      .select('id, canonical_subject_id')
      .eq('university_id', context.university_id)
      .eq('programme_id', context.programme_id)
      .eq('scheme_id', context.scheme_id)
      .eq('semester_id', context.semester_id);
    offeringQuery = row.data.current_subject_code
      ? offeringQuery.eq('subject_code', row.data.current_subject_code)
      : offeringQuery.eq('slug', row.data.subject_slug ?? '');
    offeringQuery = context.institute_id
      ? offeringQuery.eq('institute_id', context.institute_id)
      : offeringQuery.is('institute_id', null);

    const { data: offerings, error: offeringError } = await offeringQuery.limit(2);
    if (offeringError) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: 'Could not look up the current subject code',
      });
      continue;
    }
    if (!offerings?.length) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: row.data.current_subject_code
          ? `Subject code not found in the selected context: ${row.data.current_subject_code}`
          : `Subject slug not found in the selected context: ${row.data.subject_slug}`,
      });
      continue;
    }
    if (offerings.length > 1) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: row.data.current_subject_code
          ? `Subject code is ambiguous in the selected context: ${row.data.current_subject_code}`
          : `Subject slug is ambiguous in the selected context: ${row.data.subject_slug}`,
      });
      continue;
    }
    const offering = offerings[0];
    if (offering) {
      resolvedRows.push({
        lineNumber: row.lineNumber,
        offeringId: offering.id,
        canonicalSubjectId: offering.canonical_subject_id,
        data: row.data,
      });
    }
  }

  if (parsed.data.dryRun || resolveErrors.length > 0) {
    return NextResponse.json({
      dryRun: true,
      validCount: resolvedRows.length,
      errors: resolveErrors.slice(0, 10),
      errorCount: resolveErrors.length,
      preview: resolvedRows.slice(0, 10).map(({ lineNumber, data }) => ({
        lineNumber,
        data,
      })),
    });
  }

  let updatedCount = 0;
  for (const row of resolvedRows) {
    let updateOfferingQuery = admin
      .from('subject_offerings')
      .update({
        subject_code: row.data.subject_code,
        subject_name: row.data.subject_name,
      })
      .eq('id', row.offeringId);
    updateOfferingQuery = row.data.current_subject_code
      ? updateOfferingQuery.eq('subject_code', row.data.current_subject_code)
      : updateOfferingQuery.eq('slug', row.data.subject_slug ?? '');
    const { data: updatedOffering, error: offeringUpdateError } = await updateOfferingQuery
      .select('id')
      .maybeSingle();

    if (offeringUpdateError || !updatedOffering) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: offeringUpdateError
          ? 'Could not update the subject offering'
          : 'Subject changed after validation; check the CSV again before applying edits',
      });
      continue;
    }

    if (row.canonicalSubjectId) {
      const { count, error: canonicalCountError } = await admin
        .from('subject_offerings')
        .select('id', { count: 'exact', head: true })
        .eq('canonical_subject_id', row.canonicalSubjectId);
      if (canonicalCountError) {
        resolveErrors.push({
          lineNumber: row.lineNumber,
          message: 'Subject was updated, but its canonical subject could not be checked',
        });
        continue;
      }
      if (count === 1) {
        const { error: canonicalUpdateError } = await admin
          .from('subjects')
          .update({
            canonical_code: row.data.subject_code,
            name: row.data.subject_name,
          })
          .eq('id', row.canonicalSubjectId);
        if (canonicalUpdateError) {
          resolveErrors.push({
            lineNumber: row.lineNumber,
            message: 'Subject was updated, but its canonical subject could not be synchronized',
          });
          continue;
        }
      }
    }

    const { error: resourceUpdateError } = await admin
      .from('resources')
      .update({
        subject_code: row.data.subject_code,
        subject_name: row.data.subject_name,
      })
      .eq('subject_offering_id', row.offeringId);
    if (resourceUpdateError) {
      resolveErrors.push({
        lineNumber: row.lineNumber,
        message: 'Subject was updated, but its uploaded resources could not be synchronized',
      });
      continue;
    }
    updatedCount++;
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'bulk_subjects_updated',
    entity_type: 'subject_offering',
    metadata: {
      university_id: context.university_id,
      institute_id: context.institute_id,
      programme_id: context.programme_id,
      scheme_id: context.scheme_id,
      semester_id: context.semester_id,
      updatedCount,
      errorCount: resolveErrors.length,
    },
  });
  if (auditError) {
    return NextResponse.json(
      { error: `Updated ${updatedCount} subjects, but the audit log could not be recorded` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    dryRun: false,
    updatedCount,
    errors: resolveErrors.slice(0, 10),
    errorCount: resolveErrors.length,
  });
}
