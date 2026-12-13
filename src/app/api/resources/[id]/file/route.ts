import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getGoogleDriveMediaResponse } from '@/lib/google-drive/client';
import { MAX_PDF_BYTES } from '@/lib/security/pdf';

interface RouteContext {
  params: Promise<{ id: string }>;
}

function contentDisposition(title: string, download: boolean): string {
  const safeTitle = title
    .replace(/[\\/"\r\n\u0000-\u001f\u007f]/g, '_')
    .trim()
    .slice(0, 120) || 'UniPYQ resource';
  const filename = `${safeTitle}.pdf`;
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${download ? 'attachment' : 'inline'}; filename="resource.pdf"; filename*=UTF-8''${encoded}`;
}

export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const admin = createAdminClient();
  const { data: resource, error } = await admin
    .from('resources')
    .select(
      'id, status, resource_type, storage_provider, storage_key, google_drive_file_id, title, file_size_bytes'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: 'Could not load resource' }, { status: 500 });
  }
  if (
    !resource ||
    resource.status !== 'approved' ||
    resource.resource_type === 'video_link' ||
    resource.storage_provider !== 'google_drive' ||
    !resource.storage_key
  ) {
    return NextResponse.json({ error: 'Resource file not found' }, { status: 404 });
  }

  try {
    const range = request.headers.get('range') ?? undefined;
    if (range && !/^bytes=(\d+-\d*|-\d+)$/.test(range)) {
      const headers = new Headers({ 'Accept-Ranges': 'bytes' });
      if (
        resource.file_size_bytes !== null &&
        Number.isSafeInteger(Number(resource.file_size_bytes)) &&
        Number(resource.file_size_bytes) > 0
      ) {
        headers.set('Content-Range', `bytes */${resource.file_size_bytes}`);
      }
      return new Response(null, { status: 416, headers });
    }
    const upstream = await getGoogleDriveMediaResponse(
      resource.storage_key,
      range,
      resource.google_drive_file_id ?? undefined
    );
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDisposition(
        resource.title,
        new URL(request.url).searchParams.get('download') === '1'
      ),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control':
        upstream.status === 200
          ? 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
          : 'private, no-store',
    });

    const contentLength = upstream.headers.get('content-length');
    if (upstream.status !== 416 && contentLength && /^\d+$/.test(contentLength)) {
      const length = Number(contentLength);
      if (length <= MAX_PDF_BYTES) headers.set('Content-Length', contentLength);
    }

    const contentRange = upstream.headers.get('content-range');
    if (contentRange && /^(?:bytes \d+-\d+\/\d+|bytes \*\/\d+)$/.test(contentRange)) {
      headers.set('Content-Range', contentRange);
    }
    if (
      upstream.status === 206 ||
      upstream.headers.get('accept-ranges')?.toLowerCase() === 'bytes'
    ) {
      headers.set('Accept-Ranges', 'bytes');
    }

    return new Response(upstream.status === 416 ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch {
    return NextResponse.json(
      { error: 'Google Drive could not provide this resource file' },
      { status: 502 }
    );
  }
}
