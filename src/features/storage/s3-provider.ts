import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { StorageProvider } from './types';

export interface S3StorageConfig {
  providerName: 'r2' | 'b2';
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  privateBucket: string;
  publicBucket: string;
  publicBaseUrl?: string;
}

export class S3CompatibleStorageProvider implements StorageProvider {
  readonly name: 'r2' | 'b2';
  private readonly client: S3Client;
  private readonly privateBucket: string;
  private readonly publicBucket: string;
  private readonly publicBaseUrl?: string;

  constructor(config: S3StorageConfig) {
    this.name = config.providerName;
    this.privateBucket = config.privateBucket;
    this.publicBucket = config.publicBucket;
    this.publicBaseUrl = config.publicBaseUrl?.replace(/\/+$/, '');
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: config.providerName === 'b2',
    });
  }

  async createPresignedUpload(params: {
    key: string;
    fileName?: string;
    contentType: string;
    contentLength: number;
  }) {
    const expiresInSeconds = 300;
    const command = new PutObjectCommand({
      Bucket: this.privateBucket,
      Key: params.key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds,
    });

    return {
      uploadUrl,
      storageKey: params.key,
      provider: this.name,
      headers: {
        'Content-Type': params.contentType,
      },
      expiresInSeconds,
    };
  }

  async getReadUrl(params: {
    key: string;
    isPublicApproved: boolean;
    expiresInSeconds?: number;
    resourceId?: string;
  }): Promise<string> {
    if (params.isPublicApproved && this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${params.key}`;
    }

    const bucket = params.isPublicApproved
      ? this.publicBucket
      : this.privateBucket;

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: params.key,
    });

    return getSignedUrl(this.client, command, {
      expiresIn: params.expiresInSeconds ?? 300,
    });
  }

  async getFirstBytes(params: {
    key: string;
    bucketKind: 'private' | 'public';
    byteCount: number;
  }): Promise<Uint8Array | null> {
    try {
      const bucket =
        params.bucketKind === 'public' ? this.publicBucket : this.privateBucket;
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: params.key,
          Range: `bytes=0-${Math.max(0, params.byteCount - 1)}`,
        })
      );
      if (!res.Body) return null;
      return await res.Body.transformToByteArray();
    } catch {
      return null;
    }
  }

  async promoteToPublic(pendingKey: string, publicKey: string): Promise<void> {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.publicBucket,
        CopySource: `${this.privateBucket}/${pendingKey}`,
        Key: publicKey,
        ContentType: 'application/pdf',
        MetadataDirective: 'REPLACE',
      })
    );

    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.privateBucket,
        Key: pendingKey,
      })
    );
  }

  async deleteObject(
    key: string,
    bucketKind: 'private' | 'public'
  ): Promise<void> {
    const bucket =
      bucketKind === 'public' ? this.publicBucket : this.privateBucket;
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      })
    );
  }
}
