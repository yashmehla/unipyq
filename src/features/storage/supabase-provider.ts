import { createAdminClient } from '@/lib/supabase/admin';
import type { StorageProvider } from './types';

const PRIVATE_BUCKET = 'unipyq-private';
const PUBLIC_BUCKET = 'unipyq-public';

export class SupabaseStorageProvider implements StorageProvider {
  readonly name = 'supabase' as const;

  async createPresignedUpload(params: {
    key: string;
    fileName?: string;
    contentType: string;
    contentLength: number;
  }) {
    const supabase = createAdminClient();
    const { data, error } = await supabase.storage
      .from(PRIVATE_BUCKET)
      .createSignedUploadUrl(params.key);

    if (error || !data) {
      throw new Error(
        `Supabase signed upload failed: ${error?.message ?? 'unknown error'}`
      );
    }

    return {
      uploadUrl: data.signedUrl,
      storageKey: params.key,
      provider: this.name,
      headers: {
        'Content-Type': params.contentType,
      },
      expiresInSeconds: 300,
    };
  }

  async getReadUrl(params: {
    key: string;
    isPublicApproved: boolean;
    expiresInSeconds?: number;
    resourceId?: string;
  }): Promise<string> {
    const supabase = createAdminClient();
    if (params.isPublicApproved) {
      const { data } = supabase.storage
        .from(PUBLIC_BUCKET)
        .getPublicUrl(params.key);
      return data.publicUrl;
    }

    const { data, error } = await supabase.storage
      .from(PRIVATE_BUCKET)
      .createSignedUrl(params.key, params.expiresInSeconds ?? 300);

    if (error || !data) {
      throw new Error(
        `Supabase signed read failed: ${error?.message ?? 'unknown error'}`
      );
    }
    return data.signedUrl;
  }

  async getFirstBytes(params: {
    key: string;
    bucketKind: 'private' | 'public';
    byteCount: number;
  }): Promise<Uint8Array | null> {
    const supabase = createAdminClient();
    const bucket =
      params.bucketKind === 'public' ? PUBLIC_BUCKET : PRIVATE_BUCKET;
    const { data, error } = await supabase.storage.from(bucket).download(params.key);
    if (error || !data) return null;
    const slice = data.slice(0, params.byteCount);
    const buf = await slice.arrayBuffer();
    return new Uint8Array(buf);
  }

  async promoteToPublic(pendingKey: string, publicKey: string): Promise<void> {
    const supabase = createAdminClient();
    const { data, error: downloadError } = await supabase.storage
      .from(PRIVATE_BUCKET)
      .download(pendingKey);

    if (downloadError || !data) {
      throw new Error(
        `Failed to download pending object: ${downloadError?.message ?? 'missing'}`
      );
    }

    const { error: uploadError } = await supabase.storage
      .from(PUBLIC_BUCKET)
      .upload(publicKey, data, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Failed to upload public object: ${uploadError.message}`);
    }

    await supabase.storage.from(PRIVATE_BUCKET).remove([pendingKey]);
  }

  async deleteObject(
    key: string,
    bucketKind: 'private' | 'public'
  ): Promise<void> {
    const supabase = createAdminClient();
    const bucket =
      bucketKind === 'public' ? PUBLIC_BUCKET : PRIVATE_BUCKET;
    await supabase.storage.from(bucket).remove([key]);
  }
}
