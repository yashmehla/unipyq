import type { StorageProviderName } from '@/types/database';

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  provider: StorageProviderName;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface StorageProvider {
  readonly name: StorageProviderName;
  createPresignedUpload(params: {
    key: string;
    fileName?: string;
    contentType: string;
    contentLength: number;
    origin?: string;
  }): Promise<PresignedUploadResult>;
  getReadUrl(params: {
    key: string;
    isPublicApproved: boolean;
    expiresInSeconds?: number;
    resourceId?: string;
  }): Promise<string>;
  getFirstBytes(params: {
    key: string;
    bucketKind: 'private' | 'public';
    byteCount: number;
  }): Promise<Uint8Array | null>;
  promoteToPublic(pendingKey: string, publicKey: string): Promise<void>;
  deleteObject(key: string, bucketKind: 'private' | 'public'): Promise<void>;
}
