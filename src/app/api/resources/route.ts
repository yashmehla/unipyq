import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  canUploadToScope,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { createResourceSchema } from '@/features/resources/schemas';
import {
  extractYouTubeVideoId,
  fetchYouTubeOEmbed,
} from '@/features/resources/youtube';
import { extractGoogleDriveFileId } from '@/features/resources/google-drive';
import {
  getGoogleDriveFileAndFirstBytes,
} from '@/lib/google-drive/client';
import { getStorageProvider } from '@/features/storage';
import { isPdfMagicBytes } from '@/lib/security/pdf';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifySameOrigin } from '@/lib/security/origin';
import { getPlatformControlsFresh } from '@/lib/platform-settings';
import { hasAdminRole } from '@/features/auth/permissions';
import type {
  ResourceStatus,
  StorageProviderName,
  UserRoleRow,
} from '@/types/database';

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
    key: `resource_create:${user.id}`,
    maxRequests: 25,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Submission rate limit exceeded. Try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const [{ data: offering }, { data: rolesData }] = await Promise.all([
    supabase
      .from('subject_offerings')
      .select(
        'id, university_id, institute_id, programme_id, scheme_id, subject_code, subject_name, semester:semesters(number)'
      )
      .eq('id', input.subject_offering_id)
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

  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  const controls = await getPlatformControlsFresh();
  if (
    (controls.uploads_paused || controls.maintenance_mode) &&
    !hasAdminRole(roles)
  ) {
    return NextResponse.json(
      { error: 'Uploads are temporarily paused by platform administrators.' },
      { status: 503 }
    );
  }

  const allowed = canUploadToScope(roles, {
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

  let storageProviderName: StorageProviderName | null = null;
  let finalStorageKey: string | null = null;
  let googleDriveFileId: string | null = null;
  let uploadSessionId: string | null = null;
  let uploadedFileSizeBytes: number | null = null;
  let youtubeVideoId: string | null = null;
  let youtubeTitle: string | null = null;
  let youtubeChannel: string | null = null;

  if (input.resource_type === 'video_link') {
    youtubeVideoId = extractYouTubeVideoId(input.youtube_url ?? '');
    if (!youtubeVideoId) {
      return NextResponse.json(
        { error: 'Invalid YouTube URL' },
        { status: 400 }
      );
    }
    const oembed = await fetchYouTubeOEmbed(youtubeVideoId);
    youtubeTitle = oembed.title;
    youtubeChannel = oembed.channel;
  } else if (input.google_drive_url) {
    googleDriveFileId = extractGoogleDriveFileId(input.google_drive_url);
    if (!googleDriveFileId) {
      return NextResponse.json(
        { error: 'Invalid Google Drive file URL' },
        { status: 400 }
      );
    }
    storageProviderName = 'google_drive';
  } else {
    finalStorageKey = input.storage_key ?? null;

    if (!finalStorageKey) {
      return NextResponse.json(
        { error: 'Missing uploaded storage key' },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    const { data: uploadSession, error: uploadSessionError } = await adminClient
      .from('resource_upload_sessions')
      .select(
        'id, user_id, subject_offering_id, storage_provider, file_size_bytes, expires_at, consumed_at, resource_id'
      )
      .eq('storage_key', finalStorageKey)
      .maybeSingle();
    if (uploadSessionError) {
      return NextResponse.json(
        { error: 'Could not verify the upload session' },
        { status: 500 }
      );
    }
    if (!uploadSession || uploadSession.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Upload session is invalid or belongs to another user' },
        { status: 403 }
      );
    }
    if (uploadSession.subject_offering_id !== offering.id) {
      return NextResponse.json(
        { error: 'Upload session was created for a different subject' },
        { status: 400 }
      );
    }
    if (uploadSession.resource_id) {
      const { data: existingResource, error: existingResourceError } =
        await adminClient
          .from('resources')
          .select('id, status, uploaded_by')
          .eq('id', uploadSession.resource_id)
          .maybeSingle();
      if (existingResourceError) {
        return NextResponse.json(
          { error: 'Could not verify the previous resource submission' },
          { status: 500 }
        );
      }
      if (existingResource?.uploaded_by === user.id) {
        return NextResponse.json({
          id: existingResource.id,
          status: existingResource.status,
        });
      }
    }
    if (uploadSession.consumed_at) {
      return NextResponse.json(
        { error: 'This upload session has already been used' },
        { status: 409 }
      );
    }
    if (Date.parse(uploadSession.expires_at) <= Date.now()) {
      return NextResponse.json(
        { error: 'Upload session expired. Select the file and upload it again.' },
        { status: 410 }
      );
    }
    uploadedFileSizeBytes = Number(uploadSession.file_size_bytes);
    if (
      !Number.isSafeInteger(uploadedFileSizeBytes) ||
      uploadedFileSizeBytes <= 0 ||
      uploadedFileSizeBytes !== input.file_size_bytes
    ) {
      return NextResponse.json(
        { error: 'Uploaded file size does not match the initialized session' },
        { status: 400 }
      );
    }

    uploadSessionId = uploadSession.id;
    const storage = getStorageProvider(
      uploadSession.storage_provider as StorageProviderName
    );
    storageProviderName = storage.name;
    // Verify %PDF- magic bytes on the uploaded private object (single pass for Google Drive)
    let firstBytes: Uint8Array | null = null;
    try {
      if (storage.name === 'google_drive') {
        const driveInfo = await getGoogleDriveFileAndFirstBytes(finalStorageKey, 8);
        firstBytes = driveInfo?.firstBytes ?? null;
        googleDriveFileId = driveInfo?.fileId ?? null;
      } else {
        firstBytes = await storage.getFirstBytes({
          key: finalStorageKey,
          bucketKind: 'private',
          byteCount: 8,
        });
      }
    } catch {
      return NextResponse.json(
        { error: 'Could not verify the uploaded PDF in storage. Retry the upload.' },
        { status: 502 }
      );
    }

    if (!firstBytes || !isPdfMagicBytes(firstBytes)) {
      await storage.deleteObject(finalStorageKey, 'private').catch(() => {});
      return NextResponse.json(
        { error: 'Uploaded file failed PDF signature verification' },
        { status: 400 }
      );
    }
    if (storage.name === 'google_drive' && !googleDriveFileId) {
      return NextResponse.json(
        { error: 'Could not verify the uploaded Google Drive file.' },
        { status: 502 }
      );
    }
  }

  // Check optional CR auto-publish setting (OFF by default, PYQs only)
  let initialStatus: ResourceStatus = 'pending';
  let approvedAt: string | null = null;
  const isMod = hasModeratorOrAdminRole(roles);

  let resolvedInstituteId: string | null = offering.institute_id as string | null;
  if (input.scope === 'institute') {
    if (isMod && input.institute_id) {
      const { data: targetInst } = await supabase
        .from('institutes')
        .select('id')
        .eq('id', input.institute_id)
        .eq('university_id', offering.university_id)
        .maybeSingle();
      if (!targetInst) {
        return NextResponse.json(
          { error: 'Selected institute does not belong to this university.' },
          { status: 400 }
        );
      }
      resolvedInstituteId = targetInst.id as string;
    } else if (!resolvedInstituteId) {
      const matchingCr = roles.find(
        (r) =>
          r.role === 'cr' &&
          r.is_active &&
          r.institute_id !== null &&
          (r.programme_id === null || r.programme_id === offering.programme_id) &&
          (r.semester_number === null || r.semester_number === semesterNumber)
      );
      resolvedInstituteId = matchingCr?.institute_id ?? null;
    }

    if (!resolvedInstituteId) {
      return NextResponse.json(
        { error: 'Select an institute for institute-only resources.' },
        { status: 400 }
      );
    }
  }

  if (!isMod && input.resource_type === 'pyq') {
    const adminClient = createAdminClient();
    const { data: setting } = await adminClient
      .from('platform_settings')
      .select('value')
      .eq('key', 'cr_auto_publish')
      .maybeSingle();

    const cfg = setting?.value as
      | { enabled?: boolean; threshold?: number }
      | undefined;

    if (cfg?.enabled) {
      const threshold = cfg.threshold ?? 10;
      const { count } = await adminClient
        .from('resources')
        .select('id', { count: 'exact', head: true })
        .eq('uploaded_by', user.id)
        .eq('status', 'approved');

      if ((count ?? 0) >= threshold && finalStorageKey) {
        const storage = getStorageProvider(storageProviderName ?? undefined);
        const publicKey = finalStorageKey.replace(/^pending\//, 'approved/');
        try {
          await storage.promoteToPublic(finalStorageKey, publicKey);
        } catch {
          return NextResponse.json(
            { error: 'Could not finalize the uploaded file for publication.' },
            { status: 502 }
          );
        }
        finalStorageKey = publicKey;
        initialStatus = 'approved';
        approvedAt = new Date().toISOString();
      }
    }
  }

  const { data: created, error } = await supabase
    .from('resources')
    .insert({
      subject_offering_id: offering.id,
      university_id: offering.university_id,
      institute_id: resolvedInstituteId,
      programme_id: offering.programme_id,
      scheme_id: offering.scheme_id,
      semester_number: semesterNumber,
      subject_name: offering.subject_name,
      subject_code: offering.subject_code,
      scope: input.scope,
      resource_type: input.resource_type,
      pyq_exam_type:
        input.resource_type === 'pyq' ? input.pyq_exam_type ?? null : null,
      session_label: input.session_label ?? null,
      exam_year: input.exam_year ?? null,
      title: input.title,
      description: input.description ?? null,
      storage_provider: storageProviderName,
      storage_key: finalStorageKey,
      google_drive_file_id: googleDriveFileId,
      file_size_bytes:
        input.resource_type === 'video_link' || input.google_drive_url
          ? null
          : uploadedFileSizeBytes,
      youtube_video_id: youtubeVideoId,
      youtube_title: youtubeTitle,
      youtube_channel: youtubeChannel,
      contributor_name: input.contributor_name ?? null,
      class_or_teacher_source: input.class_or_teacher_source ?? null,
      original_material_confirmed: input.original_material_confirmed,
      status: initialStatus,
      approved_at: approvedAt,
      uploaded_by: user.id,
    })
    .select('id, status')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: 'Failed to record resource submission' },
      { status: 500 }
    );
  }

  if (uploadSessionId) {
    const adminClient = createAdminClient();
    const { error: consumeError } = await adminClient
      .from('resource_upload_sessions')
      .update({
        consumed_at: new Date().toISOString(),
        resource_id: created.id,
      })
      .eq('id', uploadSessionId)
      .is('consumed_at', null);
    if (consumeError) {
      return NextResponse.json(
        {
          error:
            'Resource was submitted, but the upload receipt could not be finalized. Retry the submission to confirm its status.',
        },
        { status: 500 }
      );
    }
  }

  if (created.status === 'approved') {
    revalidateTag('resources');
  }

  return NextResponse.json({
    id: created.id,
    status: created.status,
  });
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = (searchParams.get('id') ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: 'Valid resource id is required' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: existing, error: fetchError } = await admin
    .from('resources')
    .select('id, title, subject_code, status, uploaded_by, storage_provider, storage_key')
    .eq('id', id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
  }

  if (existing.uploaded_by !== user.id) {
    return NextResponse.json(
      { error: 'You can only withdraw your own submissions' },
      { status: 403 }
    );
  }

  if (existing.status !== 'pending' && existing.status !== 'rejected') {
    return NextResponse.json(
      { error: 'Only pending or rejected submissions can be withdrawn' },
      { status: 409 }
    );
  }

  if (
    existing.storage_provider &&
    existing.storage_key &&
    existing.storage_provider !== 'google_drive'
  ) {
    try {
      const storage = getStorageProvider(
        existing.storage_provider as StorageProviderName
      );
      await storage.deleteObject(existing.storage_key as string, 'private');
    } catch {
      // Storage object may already be missing; continue deleting DB row
    }
  }

  const { error: deleteError } = await admin
    .from('resources')
    .delete()
    .eq('id', id)
    .eq('uploaded_by', user.id);

  if (deleteError) {
    return NextResponse.json(
      { error: 'Failed to withdraw submission' },
      { status: 500 }
    );
  }

  await admin.from('audit_logs').insert({
    actor_user_id: user.id,
    action: 'uploader_withdraw_resource',
    entity_type: 'resource',
    entity_id: id,
    metadata: {
      title: existing.title,
      subject_code: existing.subject_code,
      previous_status: existing.status,
    },
  });

  revalidateTag('resources');
  return NextResponse.json({ ok: true });
}
