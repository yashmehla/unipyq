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
import { getStorageProvider } from '@/features/storage';
import { isPdfMagicBytes } from '@/lib/security/pdf';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import type { ResourceStatus, UserRoleRow } from '@/types/database';

export async function POST(request: Request) {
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
  const turnstileOk = await verifyTurnstileToken(input.turnstile_token);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: 'Bot verification failed' },
      { status: 400 }
    );
  }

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

  let storageProviderName: 'r2' | 'b2' | 'supabase' | 'google_drive' | null =
    null;
  let finalStorageKey: string | null = null;
  let googleDriveFileId: string | null = null;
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
    const storage = getStorageProvider();
    storageProviderName = storage.name;
    finalStorageKey = input.storage_key ?? null;

    if (!finalStorageKey) {
      return NextResponse.json(
        { error: 'Missing uploaded storage key' },
        { status: 400 }
      );
    }

    // Verify %PDF- magic bytes on the uploaded private object
    const firstBytes = await storage.getFirstBytes({
      key: finalStorageKey,
      bucketKind: 'private',
      byteCount: 8,
    });

    if (!firstBytes || !isPdfMagicBytes(firstBytes)) {
      await storage.deleteObject(finalStorageKey, 'private').catch(() => {});
      return NextResponse.json(
        { error: 'Uploaded file failed PDF signature verification' },
        { status: 400 }
      );
    }
  }

  // Check optional CR auto-publish setting (OFF by default, PYQs only)
  let initialStatus: ResourceStatus = 'pending';
  let approvedAt: string | null = null;
  const isMod = hasModeratorOrAdminRole(roles);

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
        const storage = getStorageProvider();
        const publicKey = finalStorageKey.replace(/^pending\//, 'approved/');
        await storage.promoteToPublic(finalStorageKey, publicKey);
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
      institute_id: offering.institute_id,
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
        input.resource_type === 'video_link' || googleDriveFileId
          ? null
          : input.file_size_bytes ?? null,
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

  return NextResponse.json({
    id: created.id,
    status: created.status,
  });
}
