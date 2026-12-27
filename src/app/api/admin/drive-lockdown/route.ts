import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasAdminRole } from '@/features/auth/permissions';
import { lockDownUniPYQDriveFolderBatch } from '@/lib/google-drive/client';
import { verifySameOrigin } from '@/lib/security/origin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import type { UserRoleRow } from '@/types/database';

const bodySchema = z.object({
  pageToken: z.string().min(1).max(2048).optional(),
  dryRun: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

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

  const rl = await checkRateLimit({
    key: `admin-drive-lockdown:${user.id}`,
    maxRequests: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Wait a minute before running another batch.' },
      { status: 429 }
    );
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  try {
    const result = await lockDownUniPYQDriveFolderBatch({
      pageToken: parsed.data.pageToken,
      pageSize: 25,
      dryRun: parsed.data.dryRun,
    });

    await admin.from('audit_logs').insert({
      actor_user_id: user.id,
      action: result.dryRun
        ? 'admin_drive_lockdown_preview'
        : 'admin_drive_lockdown_apply',
      entity_type: 'google_drive_folder',
      entity_id: result.folderId,
      metadata: {
        folderName: result.folderName,
        scanned: result.scanned,
        lockedCopy: result.lockedCopy,
        updatedViewerLinks: result.updatedViewerLinks,
        alreadyLocked: result.alreadyLocked,
        skipped: result.skipped,
        errors: result.errors,
        hasMore: Boolean(result.nextPageToken),
      },
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Google Drive lockdown failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
