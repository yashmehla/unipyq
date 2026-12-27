import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { canUploadToScope } from '@/features/auth/permissions';
import { presignUploadSchema } from '@/features/resources/schemas';
import { getStorageProvider } from '@/features/storage';
import { generateRandomStorageKey } from '@/lib/security/pdf';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifySameOrigin } from '@/lib/security/origin';
import { getPlatformControlsFresh } from '@/lib/platform-settings';
import { hasAdminRole } from '@/features/auth/permissions';
import type { UserRoleRow } from '@/types/database';

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit({
    key: `presign:${user.id}`,
    maxRequests: 20,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Upload rate limit exceeded. Please try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = presignUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid upload metadata', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [{ data: offering }, { data: roles }] = await Promise.all([
    supabase
      .from('subject_offerings')
      .select('id, institute_id, programme_id, semester:semesters(number)')
      .eq('id', parsed.data.subject_offering_id)
      .maybeSingle(),
    supabase.from('user_roles').select('*').eq('user_id', user.id),
  ]);

  if (!offering) {
    return NextResponse.json({ error: 'Subject not found' }, { status: 404 });
  }

  const semObj = offering.semester as { number?: number } | { number?: number }[] | null;
  const semesterNumber = Array.isArray(semObj)
    ? semObj[0]?.number
    : semObj?.number;

  if (!semesterNumber) {
    return NextResponse.json({ error: 'Invalid semester' }, { status: 400 });
  }

  const userRoles = (roles as UserRoleRow[] | null) ?? [];
  const controls = await getPlatformControlsFresh();
  if (
    (controls.uploads_paused || controls.maintenance_mode) &&
    !hasAdminRole(userRoles)
  ) {
    return NextResponse.json(
      { error: 'Uploads are temporarily paused by platform administrators.' },
      { status: 503 }
    );
  }

  const allowed = canUploadToScope(userRoles, {
    instituteId: offering.institute_id as string | null,
    programmeId: offering.programme_id as string,
    semesterNumber,
  });

  if (!allowed) {
    return NextResponse.json(
      { error: 'Forbidden: outside your CR scope' },
      { status: 403 }
    );
  }

  const storage = getStorageProvider();
  const key = generateRandomStorageKey('pending');
  const requestOrigin =
    request.headers.get('origin') ?? process.env.NEXT_PUBLIC_SITE_URL;
  let presigned: Awaited<ReturnType<typeof storage.createPresignedUpload>>;
  try {
    presigned = await storage.createPresignedUpload({
      key,
      fileName: parsed.data.file_name,
      contentType: parsed.data.content_type,
      contentLength: parsed.data.file_size_bytes,
      origin: requestOrigin,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Could not initialize the file upload.',
      },
      { status: 502 }
    );
  }

  const { error: sessionError } = await createAdminClient()
    .from('resource_upload_sessions')
    .insert({
      storage_key: key,
      user_id: user.id,
      subject_offering_id: offering.id,
      storage_provider: storage.name,
      file_size_bytes: parsed.data.file_size_bytes,
      expires_at: new Date(
        Date.now() + presigned.expiresInSeconds * 1000
      ).toISOString(),
    });
  if (sessionError) {
    return NextResponse.json(
      { error: 'Could not register the upload session. Please retry.' },
      { status: 500 }
    );
  }

  return NextResponse.json(presigned);
}
