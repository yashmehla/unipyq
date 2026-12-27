import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  getActiveCrScopes,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';
import { verifySameOrigin } from '@/lib/security/origin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import type { UserRoleRow } from '@/types/database';

const MAX_CHUNK_BYTES = 4 * 1024 * 1024; // Keep well under Vercel 4.5 MB limit

function isValidGoogleDriveUploadUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.origin === 'https://www.googleapis.com' &&
      parsed.pathname.startsWith('/upload/drive/v3/files')
    );
  } catch {
    return false;
  }
}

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

  // Only authorized uploaders (CR, moderator, admin) may proxy chunks
  const admin = createAdminClient();
  const { data: rolesData } = await admin
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);
  const roles = (rolesData as UserRoleRow[] | null) ?? [];
  if (!hasModeratorOrAdminRole(roles) && getActiveCrScopes(roles).length === 0) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rl = await checkRateLimit({
    key: `gdrive_chunk:${user.id}`,
    maxRequests: 120,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Chunk upload rate limit exceeded. Try again later.' },
      { status: 429 }
    );
  }

  const uploadUrl = request.headers.get('x-drive-upload-url');
  const contentRange = request.headers.get('x-drive-content-range');

  if (!uploadUrl || !isValidGoogleDriveUploadUrl(uploadUrl)) {
    return NextResponse.json(
      { error: 'Invalid Google Drive upload session URL.' },
      { status: 400 }
    );
  }

  if (!contentRange || !/^bytes \d+-\d+\/\d+$/.test(contentRange)) {
    return NextResponse.json(
      { error: 'Invalid Content-Range header.' },
      { status: 400 }
    );
  }

  const chunk = await request.arrayBuffer();
  if (chunk.byteLength === 0 || chunk.byteLength > MAX_CHUNK_BYTES) {
    return NextResponse.json(
      { error: 'Invalid chunk size.' },
      { status: 400 }
    );
  }

  const driveRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(chunk.byteLength),
      'Content-Range': contentRange,
    },
    body: chunk,
    cache: 'no-store',
  });

  if (driveRes.status === 308) {
    return NextResponse.json({ complete: false, status: 308 });
  }

  if (driveRes.status >= 200 && driveRes.status < 300) {
    return NextResponse.json({ complete: true, status: driveRes.status });
  }

  const errText = await driveRes.text().catch(() => '');
  return NextResponse.json(
    {
      error: `Google Drive rejected chunk (HTTP ${driveRes.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
    },
    { status: 502 }
  );
}
