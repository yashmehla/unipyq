import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
} from '@/features/auth/permissions';
import { sanitizeLogoUrl, setInstitutionLogo } from '@/lib/platform-settings';
import { verifySameOrigin } from '@/lib/security/origin';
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
    logo_url: z.string().trim().max(500).optional().nullable(),
  }),
  z.object({
    kind: z.literal('institute'),
    university_id: z.string().uuid(),
    name: z.string().trim().min(2).max(200),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).optional(),
    logo_url: z.string().trim().max(500).optional().nullable(),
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
    kind: z.literal('university'),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(160),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).nullable(),
    state: z.string().trim().max(80).nullable(),
    is_active: z.boolean(),
    logo_url: z.string().trim().max(500).optional().nullable(),
  }),
  z.object({
    kind: z.literal('institute'),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(200),
    short_name: z.string().trim().min(1).max(32),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    city: z.string().trim().max(80).nullable(),
    is_active: z.boolean(),
    logo_url: z.string().trim().max(500).optional().nullable(),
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
  z.object({
    kind: z.literal('semester'),
    id: z.string().uuid(),
    number: z.coerce.number().int().min(1).max(16),
    label: z.string().trim().min(1).max(40),
  }),
  z.object({
    kind: z.literal('programme'),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(160),
    short_name: z.string().trim().min(1).max(40),
    slug: z.string().trim().regex(slugRegex, 'Lowercase letters, numbers, hyphens only'),
    duration_semesters: z.coerce.number().int().min(1).max(16),
    is_active: z.boolean(),
  }),
]);

const catalogueDeleteSchema = z.object({
  kind: z.enum([
    'university',
    'institute',
    'programme',
    'scheme',
    'semester',
    'subject_offering',
  ]),
  id: z.string().uuid(),
});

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
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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
  if (!isSuperAdmin) {
    if (d.kind === 'subject_offering') {
      if (!d.institute_id || !instituteIds.includes(d.institute_id)) {
        return NextResponse.json(
          { error: 'You may only create subject offerings for your institute' },
          { status: 403 }
        );
      }
    } else if (d.kind === 'semester') {
      const [{ data: instRows }, { data: progRow }] = await Promise.all([
        admin.from('institutes').select('university_id').in('id', instituteIds),
        admin.from('programmes').select('university_id').eq('id', d.programme_id).maybeSingle(),
      ]);
      const allowedUnivIds = new Set(
        (instRows ?? []).map((row) => row.university_id as string)
      );
      if (!progRow || !allowedUnivIds.has(progRow.university_id as string)) {
        return NextResponse.json(
          { error: 'You may only create semesters for your university programmes' },
          { status: 403 }
        );
      }
    } else {
      return NextResponse.json(
        { error: 'You may only create semesters or subject offerings for your institute' },
        { status: 403 }
      );
    }
  }

  let insertError: { message: string } | null = null;
  let createdId: string | null = null;

  if (d.kind === 'university') {
    if (d.logo_url && !sanitizeLogoUrl(d.logo_url)) {
      return NextResponse.json(
        { error: 'Logo URL must be a valid https:// link or / relative path' },
        { status: 400 }
      );
    }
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
    if (d.logo_url && !sanitizeLogoUrl(d.logo_url)) {
      return NextResponse.json(
        { error: 'Logo URL must be a valid https:// link or / relative path' },
        { status: 400 }
      );
    }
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

    const normalizedCode = d.subject_code.replace(/[^a-z0-9]/gi, '').toUpperCase();
    let existingQuery = admin
      .from('subject_offerings')
      .select('id, canonical_subject_id')
      .eq('university_id', d.university_id)
      .eq('programme_id', d.programme_id)
      .eq('scheme_id', d.scheme_id)
      .eq('semester_id', d.semester_id)
      .eq('normalized_code', normalizedCode);
    existingQuery = d.institute_id
      ? existingQuery.eq('institute_id', d.institute_id)
      : existingQuery.is('institute_id', null);
    const { data: existingList } = await existingQuery.limit(1);
    const existingOffering = existingList?.[0];

    if (existingOffering) {
      const { error: updateExistingError } = await admin
        .from('subject_offerings')
        .update({
          subject_code: d.subject_code,
          subject_name: d.subject_name,
        })
        .eq('id', existingOffering.id);
      if (updateExistingError) {
        insertError = updateExistingError;
      } else {
        await admin
          .from('resources')
          .update({
            subject_code: d.subject_code,
            subject_name: d.subject_name,
          })
          .eq('subject_offering_id', existingOffering.id);
        if (existingOffering.canonical_subject_id) {
          const { count } = await admin
            .from('subject_offerings')
            .select('id', { count: 'exact', head: true })
            .eq('canonical_subject_id', existingOffering.canonical_subject_id);
          if (count === 1) {
            await admin
              .from('subjects')
              .update({
                canonical_code: d.subject_code,
                name: d.subject_name,
              })
              .eq('id', existingOffering.canonical_subject_id);
          }
        }
        createdId = existingOffering.id;
      }
    } else {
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
  }

  if (insertError) {
    return NextResponse.json(
      { error: insertError.message },
      { status: 400 }
    );
  }

  if (
    isSuperAdmin &&
    createdId &&
    (d.kind === 'university' || d.kind === 'institute') &&
    d.logo_url !== undefined
  ) {
    await setInstitutionLogo(createdId, sanitizeLogoUrl(d.logo_url), user.id);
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

  revalidateTag('catalogue');
  return NextResponse.json({ ok: true, id: createdId });
}

export async function PATCH(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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

  const rawPayload = parsed.data as Record<string, unknown>;
  const hasLogoField = Object.prototype.hasOwnProperty.call(rawPayload, 'logo_url');
  const rawLogoUrl = hasLogoField ? (rawPayload.logo_url as string | null | undefined) : undefined;
  if (hasLogoField && !isSuperAdmin) {
    return NextResponse.json(
      { error: 'Only Superadmins may update institution logos' },
      { status: 403 }
    );
  }
  if (rawLogoUrl && !sanitizeLogoUrl(rawLogoUrl)) {
    return NextResponse.json(
      { error: 'Logo URL must be a valid https:// link or / relative path' },
      { status: 400 }
    );
  }

  const { kind, id, ...restValues } = parsed.data as typeof parsed.data & {
    logo_url?: string | null;
  };
  const values = { ...restValues };
  delete values.logo_url;
  const table =
    kind === 'university'
      ? 'universities'
      : kind === 'institute'
        ? 'institutes'
        : kind === 'scheme'
          ? 'schemes'
          : kind === 'semester'
            ? 'semesters'
            : kind === 'programme'
              ? 'programmes'
              : 'subject_offerings';
  if (kind === 'university' && !isSuperAdmin) {
    return NextResponse.json({ error: 'Only Superadmins may edit universities' }, { status: 403 });
  }
  if (kind === 'institute' && !isSuperAdmin && !instituteIds.includes(id)) {
    return NextResponse.json({ error: 'Forbidden outside your institute scope' }, { status: 403 });
  }
  if ((kind === 'scheme' || kind === 'programme') && !isSuperAdmin) {
    return NextResponse.json({ error: 'Only Superadmins may edit schemes or programmes' }, { status: 403 });
  }
  if (kind === 'semester' && !isSuperAdmin) {
    const [{ data: instRows }, { data: semRow }] = await Promise.all([
      admin.from('institutes').select('university_id').in('id', instituteIds),
      admin.from('semesters').select('programme_id').eq('id', id).maybeSingle(),
    ]);
    if (!semRow) {
      return NextResponse.json({ error: 'Semester not found' }, { status: 404 });
    }
    const { data: progRow } = await admin
      .from('programmes')
      .select('university_id')
      .eq('id', semRow.programme_id)
      .maybeSingle();
    const allowedUnivIds = new Set(
      (instRows ?? []).map((row) => row.university_id as string)
    );
    if (!progRow || !allowedUnivIds.has(progRow.university_id as string)) {
      return NextResponse.json({ error: 'Forbidden outside your university scope' }, { status: 403 });
    }
  }

  let canonicalSubjectId: string | null = null;
  let updateCanonicalSubject = false;
  if (parsed.data.kind === 'subject_offering') {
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
    isSuperAdmin &&
    hasLogoField &&
    (kind === 'university' || kind === 'institute')
  ) {
    await setInstitutionLogo(id, sanitizeLogoUrl(rawLogoUrl), user.id);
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

  if (parsed.data.kind === 'subject_offering') {
    const { error: resourceSyncError } = await admin
      .from('resources')
      .update({
        subject_code: parsed.data.subject_code,
        subject_name: parsed.data.subject_name,
      })
      .eq('subject_offering_id', id);

    if (resourceSyncError) {
      return NextResponse.json(
        {
          error:
            'The subject was updated, but its uploaded resources could not be synchronized',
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

  revalidateTag('catalogue');
  return NextResponse.json({ ok: true, id });
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const { admin, user, isSuperAdmin, instituteIds } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = catalogueDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Select a valid catalogue record to delete' },
      { status: 400 }
    );
  }

  const { kind, id } = parsed.data;
  if (kind !== 'subject_offering' && !isSuperAdmin) {
    return NextResponse.json(
      { error: 'Only Superadmins may delete this catalogue record' },
      { status: 403 }
    );
  }

  let canonicalSubjectId: string | null = null;
  if (parsed.data.kind === 'subject_offering') {
    const { data: offering, error: offeringError } = await admin
      .from('subject_offerings')
      .select('institute_id, canonical_subject_id')
      .eq('id', id)
      .maybeSingle();

    if (offeringError) {
      return NextResponse.json({ error: 'Could not load subject offering' }, { status: 500 });
    }
    if (!offering) {
      return NextResponse.json({ error: 'Subject offering not found' }, { status: 404 });
    }
    if (!isSuperAdmin && (!offering.institute_id || !instituteIds.includes(offering.institute_id))) {
      return NextResponse.json({ error: 'Forbidden outside your institute scope' }, { status: 403 });
    }
    canonicalSubjectId = offering.canonical_subject_id;
  }

  let referenceChecks;
  if (parsed.data.kind === 'subject_offering') {
    referenceChecks = await Promise.all([
      admin
        .from('resources')
        .select('id', { count: 'exact', head: true })
        .eq('subject_offering_id', id),
    ]);
  } else if (kind === 'institute') {
    referenceChecks = await Promise.all([
      admin.from('resources').select('id', { count: 'exact', head: true }).eq('institute_id', id),
      admin.from('subject_offerings').select('id', { count: 'exact', head: true }).eq('institute_id', id),
      admin.from('user_roles').select('id', { count: 'exact', head: true }).eq('institute_id', id),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('institute_id', id),
    ]);
  } else if (kind === 'scheme') {
    referenceChecks = await Promise.all([
      admin.from('resources').select('id', { count: 'exact', head: true }).eq('scheme_id', id),
      admin.from('subject_offerings').select('id', { count: 'exact', head: true }).eq('scheme_id', id),
      admin.from('semesters').select('id', { count: 'exact', head: true }).eq('scheme_id', id),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('scheme_id', id),
    ]);
  } else if (kind === 'programme') {
    referenceChecks = await Promise.all([
      admin.from('resources').select('id', { count: 'exact', head: true }).eq('programme_id', id),
      admin.from('subject_offerings').select('id', { count: 'exact', head: true }).eq('programme_id', id),
      admin.from('semesters').select('id', { count: 'exact', head: true }).eq('programme_id', id),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('programme_id', id),
      admin.from('user_roles').select('id', { count: 'exact', head: true }).eq('programme_id', id),
    ]);
  } else if (kind === 'semester') {
    const { data: semester, error: semesterError } = await admin
      .from('semesters')
      .select('programme_id, scheme_id, number')
      .eq('id', id)
      .maybeSingle();
    if (semesterError) {
      return NextResponse.json({ error: 'Could not load semester' }, { status: 500 });
    }
    if (!semester) {
      return NextResponse.json({ error: 'Semester not found' }, { status: 404 });
    }
    referenceChecks = await Promise.all([
      admin.from('subject_offerings').select('id', { count: 'exact', head: true }).eq('semester_id', id),
      admin
        .from('resources')
        .select('id', { count: 'exact', head: true })
        .eq('programme_id', semester.programme_id)
        .eq('scheme_id', semester.scheme_id)
        .eq('semester_number', semester.number),
      admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('programme_id', semester.programme_id)
        .eq('scheme_id', semester.scheme_id)
        .eq('current_semester', semester.number),
      admin
        .from('user_roles')
        .select('id', { count: 'exact', head: true })
        .eq('programme_id', semester.programme_id)
        .eq('semester_number', semester.number),
    ]);
  } else {
    referenceChecks = await Promise.all([
      admin.from('resources').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('subject_offerings').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('institutes').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('programmes').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('schemes').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('university_id', id),
      admin.from('user_roles').select('id', { count: 'exact', head: true }).eq('university_id', id),
    ]);
  }

  const referenceError = referenceChecks.find((result) => result.error);
  if (referenceError?.error) {
    return NextResponse.json({ error: 'Could not check whether the record is in use' }, { status: 500 });
  }
  if (referenceChecks.some((result) => (result.count ?? 0) > 0)) {
    return NextResponse.json(
      { error: 'This record is in use and cannot be deleted. Deactivate it instead to preserve existing data.' },
      { status: 409 }
    );
  }

  const table =
    kind === 'subject_offering'
      ? 'subject_offerings'
      : kind === 'university'
        ? 'universities'
        : kind === 'institute'
          ? 'institutes'
          : kind === 'programme'
            ? 'programmes'
            : kind === 'scheme'
              ? 'schemes'
              : 'semesters';
  const { data: deleted, error: deleteError } = await admin
    .from(table)
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (deleteError) {
    return NextResponse.json(
      { error: 'Could not delete the record because it is still referenced by other data' },
      { status: 409 }
    );
  }
  if (!deleted) {
    return NextResponse.json({ error: 'Catalogue record not found' }, { status: 404 });
  }

  if (canonicalSubjectId) {
    const { count, error: canonicalCountError } = await admin
      .from('subject_offerings')
      .select('id', { count: 'exact', head: true })
      .eq('canonical_subject_id', canonicalSubjectId);
    if (canonicalCountError) {
      return NextResponse.json(
        { error: 'Subject deleted, but could not check for its unused canonical record' },
        { status: 500 }
      );
    }
    if (count === 0) {
      const { error: canonicalDeleteError } = await admin
        .from('subjects')
        .delete()
        .eq('id', canonicalSubjectId);
      if (canonicalDeleteError) {
        return NextResponse.json(
          { error: 'Subject deleted, but its unused canonical record could not be removed' },
          { status: 500 }
        );
      }
    }
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: `catalogue_delete_${kind}`,
    entity_type: kind,
    entity_id: id,
  });
  if (auditError) {
    return NextResponse.json(
      { error: 'Record was deleted but the audit log could not be recorded' },
      { status: 500 }
    );
  }

  revalidateTag('catalogue');
  return NextResponse.json({ ok: true, id });
}
