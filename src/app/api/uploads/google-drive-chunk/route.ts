import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const ALLOWED_DRIVE_UPLOAD_PREFIX =
  'https://www.googleapis.com/upload/drive/v3/files';
const MAX_CHUNK_BYTES = 4 * 1024 * 1024; // Keep well under Vercel 4.5 MB limit

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const uploadUrl = request.headers.get('x-drive-upload-url');
  const contentRange = request.headers.get('x-drive-content-range');

  if (
    !uploadUrl ||
    !uploadUrl.startsWith(ALLOWED_DRIVE_UPLOAD_PREFIX)
  ) {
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
