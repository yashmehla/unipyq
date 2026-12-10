import { getServerEnv } from '@/lib/env.server';
import { GoogleDriveStorageProvider } from './google-drive-provider';
import { S3CompatibleStorageProvider } from './s3-provider';
import { SupabaseStorageProvider } from './supabase-provider';
import type { StorageProvider } from './types';
import type { StorageProviderName } from '@/types/database';

export function getStorageProvider(
  providerName?: StorageProviderName
): StorageProvider {
  const env = getServerEnv();
  const selectedProvider = providerName ?? env.STORAGE_PROVIDER;

  if (selectedProvider === 'google_drive') {
    return new GoogleDriveStorageProvider();
  }

  if (selectedProvider === 'supabase') {
    return new SupabaseStorageProvider();
  }

  if (selectedProvider === 'b2') {
    const endpoint = process.env.B2_ENDPOINT;
    const region = process.env.B2_REGION;
    const accessKeyId = process.env.B2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.B2_SECRET_ACCESS_KEY;
    const privateBucket = process.env.B2_PRIVATE_BUCKET;
    const publicBucket = process.env.B2_PUBLIC_BUCKET;

    if (
      !endpoint ||
      !region ||
      !accessKeyId ||
      !secretAccessKey ||
      !privateBucket ||
      !publicBucket
    ) {
      throw new Error('Missing Backblaze B2 storage environment variables');
    }

    return new S3CompatibleStorageProvider({
      providerName: 'b2',
      endpoint,
      region,
      accessKeyId,
      secretAccessKey,
      privateBucket,
      publicBucket,
      publicBaseUrl: process.env.B2_PUBLIC_BASE_URL,
    });
  }

  // Default: Cloudflare R2
  if (
    !env.R2_ACCOUNT_ID ||
    !env.R2_ACCESS_KEY_ID ||
    !env.R2_SECRET_ACCESS_KEY ||
    !env.R2_PRIVATE_BUCKET ||
    !env.R2_PUBLIC_BUCKET
  ) {
    throw new Error('Missing Cloudflare R2 storage environment variables');
  }

  return new S3CompatibleStorageProvider({
    providerName: 'r2',
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: 'auto',
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    privateBucket: env.R2_PRIVATE_BUCKET,
    publicBucket: env.R2_PUBLIC_BUCKET,
    publicBaseUrl: env.R2_PUBLIC_BASE_URL,
  });
}
