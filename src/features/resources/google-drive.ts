const DRIVE_ID_REGEX = /^[A-Za-z0-9_-]{15,60}$/;

/**
 * Extracts a Google Drive file ID from common share/view/preview URLs:
 * - https://drive.google.com/file/d/<ID>/view?usp=sharing
 * - https://drive.google.com/open?id=<ID>
 * - https://drive.google.com/uc?id=<ID>
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') {
    return null;
  }

  let candidate: string | null = null;
  const fileMatch = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(parsed.pathname);
  if (fileMatch?.[1]) {
    candidate = fileMatch[1];
  } else if (parsed.searchParams.has('id')) {
    candidate = parsed.searchParams.get('id');
  }

  if (!candidate || !DRIVE_ID_REGEX.test(candidate)) {
    return null;
  }

  return candidate;
}

export function getGoogleDrivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function getGoogleDriveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/view`;
}
