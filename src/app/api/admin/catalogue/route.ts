import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
} from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

const slugRegex = /^[a-z0-9-]+$/;

const cataloguePayloadSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('university'),
    name: z.string().trim().min(2).max(160),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
  }),
  z.object({
    kind: z.literal('institute'),
    university_id: z.string().uuid(),
    name: z.string().trim().min(2).max(200),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).optional(),
  }),
  z.object({
    kind: z.literal('programme'),
    university_id: z.string().uuid(),
    name: z.string().trim().min(2).max(160),
    short_name: z.string().trim().min(1).max(40),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    duration_semesters: z.coerce.number().int().min(1).max(16),
  }),
  z.object({
    kind: z.literal('scheme'),
    university_id: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(1).max(32),
    effective_from_year: z.coerce.number().int().min(1990).max(2100).optional(),
  }),
  z.object({
    kind: z.literal('semester'),
    programme_id: z.string().uuid(),
    scheme_id: z.string().uuid(),
    number: z.coerce.number().int().min(1).max(16),
    label: z.string().trim().min(1).max(40),
  }),
  z.object({
    kind: z.literal('subject_offering'),
    university_id: z.string().uuid(),
    institute_id: z.string().uuid().optional().nullable(),
    programme_id: z.string().uuid(),
    scheme_id: z.string().uuid(),
    semester_id: z.string().uuid(),
    subject_code: z.string().trim().min(2).max(40),
    subject_name: z.string().trim().min(2).max(160),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
  }),
]);

const catalogueUpdateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('institute'),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(200),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).nullable(),
    is_active: z.boolean(),
  }),
  z.object({
    kind: z.literal('subject_offering'),
    id: z.string().uuid(),
    subject_code: z.string().trim().min(2).max(40),
    subject_name: z.string().trim().min(2).max(160),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    is_active: z.boolean(),
    scheme_id: z.string().uuid(),
    semester_id: z.string().uuid(),
  }),
  z.object({
    kind: z.literal('scheme'),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(1).max(32),
    effective_from_year: z.number().int().min(1990).max(2100).nullable(),
    is_active: z.boolean(),
  }),
]);

async function authorizeAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const admin = createAdminClient();
  const { data: roles, error } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (error) {
    return {
      response: NextResponse.json(
        { error: 'Could not verify admin permissions' },
        { status: 500 }
      ),
    };
  }
  const callerRoles = (roles as UserRoleRow[] | null) ?? [];
  if (!hasAdminConsoleRole(callerRoles)) {
    return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  return {
    admin,
    user,
    isSuperAdmin: hasAdminRole(callerRoles),
    instituteIds: getActiveInstituteAdminScopes(callerRoles)
      .map((role) => role.institute_id)
      .filter((id): id is string => Boolean(id)),
  };
}

export async function POST(request: Request) {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const { admin, user, isSuperAdmin, instituteIds } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = cataloguePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (
    !isSuperAdmin &&
    (d.kind !== 'subject_offering' ||
      !d.institute_id ||
      !instituteIds.includes(d.institute_id))
  ) {
    return NextResponse.json(
      { error: 'You may only create subject offerings for your institute' },
      { status: 403 }
    );
  }

  let insertError: { message: string } | null = null;
  let createdId: string | null = null;

  if (d.kind === 'university') {
    const res = await admin
      .from('universities')
      .insert({
        name: d.name,
        short_name: d.short_name,
        slug: d.slug,
        city: d.city || null,
        state: d.state || null,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  } else if (d.kind === 'institute') {
    const res = await admin
      .from('institutes')
      .insert({
        university_id: d.university_id,
        name: d.name,
        short_name: d.short_name,
        slug: d.slug,
        city: d.city || null,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  } else if (d.kind === 'programme') {
    const res = await admin
      .from('programmes')
      .insert({
        university_id: d.university_id,
        name: d.name,
        short_name: d.short_name,
        slug: d.slug,
        duration_semesters: d.duration_semesters,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  } else if (d.kind === 'scheme') {
    const res = await admin
      .from('schemes')
      .insert({
        university_id: d.university_id,
        name: d.name,
        code: d.code,
        effective_from_year: d.effective_from_year ?? null,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  } else if (d.kind === 'semester') {
    const res = await admin
      .from('semesters')
      .insert({
        programme_id: d.programme_id,
        scheme_id: d.scheme_id,
        number: d.number,
        label: d.label,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  } else {
    const [
      { data: institute, error: instituteError },
      { data: programme, error: programmeError },
      { data: scheme, error: schemeError },
      { data: semester, error: semesterError },
    ] = await Promise.all([
      d.institute_id
        ? admin
            .from('institutes')
            .select('university_id')
            .eq('id', d.institute_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      admin
        .from('programmes')
        .select('university_id')
        .eq('id', d.programme_id)
        .maybeSingle(),
      admin
        .from('schemes')
        .select('university_id')
        .eq('id', d.scheme_id)
        .maybeSingle(),
      admin
        .from('semesters')
        .select('programme_id, scheme_id')
        .eq('id', d.semester_id)
        .maybeSingle(),
    ]);

    if (
      instituteError ||
      programmeError ||
      schemeError ||
      semesterError ||
      !programme ||
      !scheme ||
      !semester ||
      (d.institute_id && !institute) ||
      programme.university_id !== d.university_id ||
      scheme.university_id !== d.university_id ||
      (institute && institute.university_id !== d.university_id) ||
      semester.programme_id !== d.programme_id ||
      semester.scheme_id !== d.scheme_id
    ) {
      return NextResponse.json(
        { error: 'Subject offering must use matching institute, programme, scheme, and semester records' },
        { status: 400 }
      );
    }

    const res = await admin
      .from('subject_offerings')
      .insert({
        university_id: d.university_id,
        institute_id: d.institute_id || null,
        programme_id: d.programme_id,
        scheme_id: d.scheme_id,
        semester_id: d.semester_id,
        subject_code: d.subject_code,
        subject_name: d.subject_name,
        slug: d.slug,
      })
      .select('id')
      .single();
    insertError = res.error;
    createdId = (res.data?.id as string | undefined) ?? null;
  }

  if (insertError) {
    return NextResponse.json(
      { error: insertError.message },
      { status: 400 }
    );
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `catalogue_create_${d.kind}`,
    entity_type: d.kind,
    entity_id: createdId,
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Catalogue item was created but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, id: createdId });
}

export async function PATCH(request: Request) {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const { admin, user, isSuperAdmin, instituteIds } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = catalogueUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { kind, id, ...values } = parsed.data;
  const table =
    kind === 'institute'
      ? 'institutes'
      : kind === 'scheme'
        ? 'schemes'
        : 'subject_offerings';
  if (kind === 'institute' && !isSuperAdmin && !instituteIds.includes(id)) {
    return NextResponse.json({ error: 'Forbidden outside your institute scope' }, { status: 403 });
  }
  if (kind === 'scheme' && !isSuperAdmin) {
    return NextResponse.json({ error: 'Only Superadmins may edit schemes' }, { status: 403 });
  }

  let canonicalSubjectId: string | null = null;
  let updateCanonicalSubject = false;
  if (kind === 'subject_offering') {
    const { data: offering, error: offeringLookupError } = await admin
      .from('subject_offerings')
      .select('canonical_subject_id, institute_id, university_id, programme_id')
      .eq('id', id)
      .maybeSingle();

    if (offeringLookupError) {
      return NextResponse.json(
        { error: 'Could not load the subject offering' },
        { status: 500 }
      );
    }
    if (!offering) {
      return NextResponse.json({ error: 'Catalogue item not found' }, { status: 404 });
    }
    if (
      !isSuperAdmin &&
      (!offering.institute_id || !instituteIds.includes(offering.institute_id))
    ) {
      return NextResponse.json({ error: 'Forbidden outside your institute scope' }, { status: 403 });
    }

    const [
      { data: scheme, error: schemeError },
      { data: semester, error: semesterError },
    ] = await Promise.all([
      admin
        .from('schemes')
        .select('university_id')
        .eq('id', parsed.data.scheme_id)
        .maybeSingle(),
      admin
        .from('semesters')
        .select('programme_id, scheme_id')
        .eq('id', parsed.data.semester_id)
        .maybeSingle(),
    ]);

    if (schemeError || semesterError) {
      return NextResponse.json(
        { error: 'Could not verify the selected scheme and semester' },
        { status: 500 }
      );
    }
    if (
      !scheme ||
      !semester ||
      scheme.university_id !== offering.university_id ||
      semester.programme_id !== offering.programme_id ||
      semester.scheme_id !== parsed.data.scheme_id
    ) {
      return NextResponse.json(
        { error: 'Selected scheme and semester must match this subject’s university and programme' },
        { status: 400 }
      );
    }

    canonicalSubjectId = offering.canonical_subject_id;
    if (canonicalSubjectId) {
      const { count, error: countError } = await admin
        .from('subject_offerings')
        .select('id', { count: 'exact', head: true })
        .eq('canonical_subject_id', canonicalSubjectId);

      if (countError) {
        return NextResponse.json(
          { error: 'Could not verify the subject equivalence' },
          { status: 500 }
        );
      }
      updateCanonicalSubject = count === 1;
    }
  }

  const { data: updated, error } = await admin
    .from(table)
    .update(values)
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!updated) {
    return NextResponse.json({ error: 'Catalogue item not found' }, { status: 404 });
  }

  if (
    parsed.data.kind === 'subject_offering' &&
    updateCanonicalSubject &&
    canonicalSubjectId
  ) {
    const { error: canonicalUpdateError } = await admin
      .from('subjects')
      .update({
        canonical_code: parsed.data.subject_code,
        name: parsed.data.subject_name,
      })
      .eq('id', canonicalSubjectId);

    if (canonicalUpdateError) {
      return NextResponse.json(
        {
          error:
            'The offering was updated, but its canonical subject could not be synchronized',
        },
        { status: 500 }
      );
    }
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `catalogue_update_${kind}`,
    entity_type: kind,
    entity_id: id,
    metadata: values,
  });

  if (auditError) {
    return NextResponse.json(
      { error: 'Catalogue item was updated but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, id });
}
