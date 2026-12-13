import {
  createGoogleDriveUploadSession,
  deleteGoogleDriveFileForStorageKey,
  getGoogleDriveFirstBytes,
  verifyGoogleDriveFileForStorageKey,
} from '@/lib/google-drive/client';
import type { StorageProvider } from './types';

export class GoogleDriveStorageProvider implements StorageProvider {
  readonly name = 'google_drive' as const;

  async createPresignedUpload(params: {
    key: string;
    fileName?: string;
    contentType: string;
    contentLength: number;
    origin?: string;
  }) {
    const uploadUrl = await createGoogleDriveUploadSession(params);
    return {
      uploadUrl,
      storageKey: params.key,
      provider: this.name,
      headers: { 'Content-Type': params.contentType },
      expiresInSeconds: 7 * 24 * 60 * 60,
    };
  }

  async getReadUrl(params: {
    key: string;
    isPublicApproved: boolean;
    resourceId?: string;
  }): Promise<string> {
    if (!params.isPublicApproved || !params.resourceId) {
      throw new Error('Only approved UniPYQ Drive files can be viewed.');
    }
    return `/api/resources/${encodeURIComponent(params.resourceId)}/file`;
  }

  async getFirstBytes(params: {
    key: string;
    bucketKind: 'private' | 'public';
    byteCount: number;
  }): Promise<Uint8Array | null> {
    void params.bucketKind;
    return getGoogleDriveFirstBytes(params.key, params.byteCount);
  }

  async promoteToPublic(pendingKey: string, publicKey: string): Promise<void> {
    const pendingToken = pendingKey.replace(/^pending\//, '');
    const publicToken = publicKey.replace(/^approved\//, '');
    if (!pendingKey.startsWith('pending/') || pendingToken !== publicToken) {
      throw new Error('Invalid UniPYQ Drive approval transition.');
    }
    await verifyGoogleDriveFileForStorageKey(pendingKey);
  }

  async deleteObject(
    key: string,
    _bucketKind: 'private' | 'public'
  ): Promise<void> {
    await deleteGoogleDriveFileForStorageKey(key);
  }
}
