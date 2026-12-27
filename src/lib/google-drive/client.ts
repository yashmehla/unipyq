import { MAX_PDF_BYTES } from '@/lib/security/pdf';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const FOLDER_APP_PROPERTY = 'unipyqFolder';
const STORAGE_KEY_APP_PROPERTY = 'unipyqStorageKey';

if (typeof window !== 'undefined') {
  throw new Error('Google Drive client must only be used on the server.');
}

interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
  trashed?: boolean;
  copyRequiresWriterPermission?: boolean;
}

interface GoogleDrivePermission {
  id: string;
  type: string;
  role: string;
}

export interface DriveLockdownBatchResult {
  folderId: string;
  folderName: string;
  dryRun: boolean;
  scanned: number;
  lockedCopy: number;
  updatedViewerLinks: number;
  alreadyLocked: number;
  skipped: number;
  errors: number;
  errorSamples: string[];
  nextPageToken: string | null;
}

let cachedAccessToken: { value: string; expiresAt: number } | null = null;
let tokenRequest: Promise<string> | null = null;
let cachedFolderId: string | null = null;
let folderRequest: Promise<string> | null = null;

function getOAuthConfig() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } =
    process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
    throw new Error('Google Drive is not configured. Add its server-side OAuth credentials.');
  }
  return { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN };
}

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value;
  }
  if (tokenRequest) return tokenRequest;

  tokenRequest = (async () => {
    const config = getOAuthConfig();
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.GOOGLE_CLIENT_ID,
        client_secret: config.GOOGLE_CLIENT_SECRET,
        refresh_token: config.GOOGLE_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(
        response.status === 400 || response.status === 401
          ? 'Google Drive authorization has expired. Reconnect the configured Workspace account.'
          : 'Google Drive authentication failed.'
      );
    }

    const token = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!token.access_token) {
      throw new Error('Google Drive did not return an access token.');
    }

    cachedAccessToken = {
      value: token.access_token,
      expiresAt: Date.now() + (token.expires_in ?? 3600) * 1000,
    };
    return token.access_token;
  })();

  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

function driveErrorMessage(status: number): string {
  if (status === 401) {
    cachedAccessToken = null;
    return 'Google Drive authorization has expired. Reconnect the configured Workspace account.';
  }
  if (status === 403) return 'Google Drive access is blocked by account or Workspace policy.';
  if (status === 404) return 'The managed Google Drive file could not be found.';
  if (status === 429) return 'Google Drive rate limit reached. Try again shortly.';
  return 'Google Drive request failed.';
}

async function driveRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${DRIVE_API}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(driveErrorMessage(response.status));
  return response;
}

async function getUniPYQFolderId(): Promise<string> {
  if (cachedFolderId) return cachedFolderId;
  if (folderRequest) return folderRequest;

  folderRequest = (async () => {
    const query = `appProperties has { key='${FOLDER_APP_PROPERTY}' and value='v1' } and mimeType='${FOLDER_MIME_TYPE}' and trashed=false`;
    const search = await driveRequest(
      `/files?q=${encodeURIComponent(query)}&pageSize=2&fields=files(id,name,mimeType)`
    );
    const result = (await search.json()) as { files?: GoogleDriveFile[] };
    const existing = result.files?.[0];
    if (existing?.id) {
      cachedFolderId = existing.id;
      return existing.id;
    }

    const create = await driveRequest('/files?fields=id,name,mimeType', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'UniPYQ',
        mimeType: FOLDER_MIME_TYPE,
        appProperties: { [FOLDER_APP_PROPERTY]: 'v1' },
      }),
    });
    const folder = (await create.json()) as GoogleDriveFile;
    if (!folder.id) throw new Error('Google Drive did not create the UniPYQ folder.');
    cachedFolderId = folder.id;
    return folder.id;
  })();

  try {
    return await folderRequest;
  } finally {
    folderRequest = null;
  }
}

function storageKeyToken(key: string): string {
  const match = /^(?:pending|approved)\/([0-9a-f-]{36})\.pdf$/i.exec(key);
  if (!match?.[1]) throw new Error('Invalid managed Google Drive storage key.');
  return match[1].toLowerCase();
}

async function getFileForStorageKey(
  key: string,
  validatePdf = true,
  fileId?: string
): Promise<GoogleDriveFile | null> {
  const token = storageKeyToken(key);
  let file: GoogleDriveFile | undefined;
  if (fileId) {
    const response = await driveRequest(
      `/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,parents,appProperties,trashed`
    );
    file = (await response.json()) as GoogleDriveFile;
  } else {
    const query = `appProperties has { key='${STORAGE_KEY_APP_PROPERTY}' and value='${token}' } and trashed=false`;
    const response = await driveRequest(
      `/files?q=${encodeURIComponent(query)}&pageSize=2&fields=files(id,name,mimeType,size,parents,appProperties,trashed)`
    );
    const result = (await response.json()) as { files?: GoogleDriveFile[] };
    const files = result.files ?? [];
    if (files.length > 1) {
      throw new Error('Multiple Google Drive files matched a managed upload.');
    }
    file = files[0];
  }
  if (!file) return null;

  const folderId = await getUniPYQFolderId();
  if (
    file.trashed ||
    file.appProperties?.[STORAGE_KEY_APP_PROPERTY] !== token ||
    !file.parents?.includes(folderId)
  ) {
    throw new Error('The Google Drive file does not match this UniPYQ upload.');
  }
  if (validatePdf) {
    const size = Number(file.size);
    if (
      file.mimeType !== 'application/pdf' ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_PDF_BYTES
    ) {
      throw new Error('The Google Drive PDF is empty or exceeds the 15 MB limit.');
    }
  }
  return file;
}

export async function createGoogleDriveUploadSession(params: {
  key: string;
  fileName?: string;
  contentType: string;
  contentLength: number;
  origin?: string;
}): Promise<string> {
  if (params.contentType !== 'application/pdf') {
    throw new Error('Only PDF files can be uploaded to UniPYQ Drive.');
  }
  const token = storageKeyToken(params.key);
  const folderId = await getUniPYQFolderId();
  const safeName = ((params.fileName ?? 'UniPYQ upload.pdf')
    .replace(/[\\/\u0000-\u001f\u007f]/g, '_')
    .trim()
    .slice(0, 150) || 'UniPYQ upload');
  const fileName = safeName.toLowerCase().endsWith('.pdf')
    ? safeName
    : `${safeName}.pdf`;
  const accessToken = await getAccessToken();
  const uploadOrigin =
    params.origin || process.env.NEXT_PUBLIC_SITE_URL || undefined;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': params.contentType,
    'X-Upload-Content-Length': String(params.contentLength),
  };
  if (uploadOrigin) {
    headers.Origin = uploadOrigin;
  }
  const response = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: fileName || 'UniPYQ upload.pdf',
        mimeType: params.contentType,
        parents: [folderId],
        copyRequiresWriterPermission: true,
        appProperties: { [STORAGE_KEY_APP_PROPERTY]: token },
      }),
      cache: 'no-store',
    }
  );
  if (!response.ok) throw new Error(driveErrorMessage(response.status));
  const sessionUrl = response.headers.get('Location');
  if (!sessionUrl || !sessionUrl.startsWith('https://www.googleapis.com/upload/')) {
    throw new Error('Google Drive did not return a valid resumable upload session.');
  }
  return sessionUrl;
}

export async function getGoogleDriveFileAndFirstBytes(
  key: string,
  byteCount: number
): Promise<{ fileId: string; firstBytes: Uint8Array | null } | null> {
  const file = await getFileForStorageKey(key);
  if (!file) return null;

  const accessToken = await getAccessToken();
  const controller = new AbortController();
  const response = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Range: `bytes=0-${Math.max(0, byteCount - 1)}`,
      },
      cache: 'no-store',
      signal: controller.signal,
    }
  );
  if (!response.ok || !response.body) {
    throw new Error(driveErrorMessage(response.status));
  }

  const reader = response.body.getReader();
  const result = new Uint8Array(byteCount);
  let length = 0;
  while (length < byteCount) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = byteCount - length;
    const chunk = value.subarray(0, remaining);
    result.set(chunk, length);
    length += chunk.length;
  }
  controller.abort();
  return { fileId: file.id, firstBytes: result.subarray(0, length) };
}

export async function getGoogleDriveFirstBytes(
  key: string,
  byteCount: number
): Promise<Uint8Array | null> {
  const res = await getGoogleDriveFileAndFirstBytes(key, byteCount);
  return res?.firstBytes ?? null;
}

export async function getGoogleDriveFileIdForStorageKey(
  key: string
): Promise<string | null> {
  return (await getFileForStorageKey(key))?.id ?? null;
}

export async function getGoogleDriveMediaResponse(
  key: string,
  range?: string,
  fileId?: string
): Promise<Response> {
  const file = await getFileForStorageKey(key, true, fileId);
  if (!file) throw new Error('The managed Google Drive file could not be found.');
  const accessToken = await getAccessToken();
  const response = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(range ? { Range: range } : {}),
      },
      cache: 'no-store',
    }
  );
  if (!response.ok && response.status !== 416) {
    throw new Error(driveErrorMessage(response.status));
  }
  return response;
}

export async function verifyGoogleDriveFileForStorageKey(
  key: string
): Promise<void> {
  const file = await getFileForStorageKey(key);
  if (!file) throw new Error('The managed Google Drive file could not be found.');

  // Disable download/print/copy for viewers and commenters.
  try {
    await driveRequest(
      `/files/${encodeURIComponent(file.id)}?fields=id,copyRequiresWriterPermission`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ copyRequiresWriterPermission: true }),
      }
    );
  } catch {
    // Do not block approval if Drive rejects metadata update on this file
  }

  // Ensure "Anyone with the link" is set strictly to Viewer (reader) and not searchable.
  try {
    const permsRes = await driveRequest(
      `/files/${encodeURIComponent(file.id)}/permissions?fields=permissions(id,type,role)&pageSize=100`
    );
    const permsData = (await permsRes.json()) as {
      permissions?: GoogleDrivePermission[];
    };
    const anyonePerms = (permsData.permissions ?? []).filter(
      (perm) => perm.type === 'anyone'
    );
    if (anyonePerms.length === 0) {
      await driveRequest(`/files/${encodeURIComponent(file.id)}/permissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
          allowFileDiscovery: false,
        }),
      });
    } else {
      for (const perm of anyonePerms) {
        if (perm.role !== 'reader') {
          await driveRequest(
            `/files/${encodeURIComponent(file.id)}/permissions/${encodeURIComponent(perm.id)}`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: 'reader' }),
            }
          );
        }
      }
    }
  } catch {
    // Do not block approval if Workspace admin policy restricts external link sharing
  }
}

export async function lockDownUniPYQDriveFolderBatch(options: {
  pageToken?: string;
  pageSize?: number;
  dryRun?: boolean;
} = {}): Promise<DriveLockdownBatchResult> {
  const dryRun = options.dryRun !== false;
  const pageSize = Math.min(Math.max(Math.trunc(options.pageSize ?? 25), 1), 50);

  const folderId = await getUniPYQFolderId();
  if (!/^[A-Za-z0-9_-]+$/.test(folderId)) {
    throw new Error('Invalid managed UniPYQ folder identifier.');
  }

  // Re-verify the target folder itself carries the UniPYQ marker before listing or writing.
  const folderRes = await driveRequest(
    `/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,appProperties,trashed`
  );
  const folder = (await folderRes.json()) as GoogleDriveFile;
  if (
    !folder ||
    folder.trashed ||
    folder.mimeType !== FOLDER_MIME_TYPE ||
    folder.appProperties?.[FOLDER_APP_PROPERTY] !== 'v1'
  ) {
    throw new Error(
      'Refusing to run Drive lockdown: the managed UniPYQ folder marker could not be verified.'
    );
  }

  // Query strictly direct, non-folder, non-trashed children inside the UniPYQ folder only.
  const query = `'${folderId}' in parents and mimeType != '${FOLDER_MIME_TYPE}' and trashed = false`;
  const params = new URLSearchParams({
    q: query,
    pageSize: String(pageSize),
    fields:
      'nextPageToken,files(id,name,mimeType,parents,appProperties,trashed,copyRequiresWriterPermission)',
  });
  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const listRes = await driveRequest(`/files?${params.toString()}`);
  const listData = (await listRes.json()) as {
    files?: GoogleDriveFile[];
    nextPageToken?: string;
  };
  const files = listData.files ?? [];

  let scanned = 0;
  let lockedCopy = 0;
  let updatedViewerLinks = 0;
  let alreadyLocked = 0;
  let skipped = 0;
  let errors = 0;
  const errorSamples: string[] = [];

  for (const file of files) {
    // Defense-in-depth: never touch folders, trashed items, or anything outside UniPYQ's folderId.
    if (
      file.trashed ||
      file.mimeType === FOLDER_MIME_TYPE ||
      !file.parents?.includes(folderId)
    ) {
      skipped += 1;
      continue;
    }

    scanned += 1;
    try {
      const needsCopyLock = file.copyRequiresWriterPermission !== true;
      const permsRes = await driveRequest(
        `/files/${encodeURIComponent(file.id)}/permissions?fields=permissions(id,type,role)&pageSize=100`
      );
      const permsData = (await permsRes.json()) as {
        permissions?: GoogleDrivePermission[];
      };
      // Only ensure "anyone with the link" is Viewer (reader); never touch owner/user/group/domain.
      const anyonePerms = (permsData.permissions ?? []).filter(
        (perm) => perm.type === 'anyone'
      );
      const needsViewerCreate = anyonePerms.length === 0;
      const nonReaderAnyonePerms = anyonePerms.filter(
        (perm) => perm.role !== 'reader'
      );
      const needsViewerUpdate =
        needsViewerCreate || nonReaderAnyonePerms.length > 0;

      if (!needsCopyLock && !needsViewerUpdate) {
        alreadyLocked += 1;
        continue;
      }

      if (dryRun) {
        if (needsCopyLock) lockedCopy += 1;
        if (needsViewerUpdate) updatedViewerLinks += 1;
        continue;
      }

      if (needsCopyLock) {
        await driveRequest(
          `/files/${encodeURIComponent(file.id)}?fields=id,copyRequiresWriterPermission`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ copyRequiresWriterPermission: true }),
          }
        );
        lockedCopy += 1;
      }

      if (needsViewerCreate) {
        await driveRequest(`/files/${encodeURIComponent(file.id)}/permissions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'reader',
            type: 'anyone',
            allowFileDiscovery: false,
          }),
        });
        updatedViewerLinks += 1;
      } else if (nonReaderAnyonePerms.length > 0) {
        for (const perm of nonReaderAnyonePerms) {
          await driveRequest(
            `/files/${encodeURIComponent(file.id)}/permissions/${encodeURIComponent(perm.id)}`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: 'reader' }),
            }
          );
        }
        updatedViewerLinks += 1;
      }
    } catch (err) {
      errors += 1;
      if (errorSamples.length < 5) {
        const msg = err instanceof Error ? err.message : 'Drive update failed';
        errorSamples.push(`${file.name.slice(0, 60)}: ${msg}`);
      }
    }
  }

  return {
    folderId,
    folderName: folder.name,
    dryRun,
    scanned,
    lockedCopy,
    updatedViewerLinks,
    alreadyLocked,
    skipped,
    errors,
    errorSamples,
    nextPageToken: listData.nextPageToken ?? null,
  };
}

export async function deleteGoogleDriveFileForStorageKey(
  key: string
): Promise<void> {
  const file = await getFileForStorageKey(key, false);
  if (!file) return;
  await driveRequest(`/files/${encodeURIComponent(file.id)}`, { method: 'DELETE' });
}
