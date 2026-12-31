import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type {
  InspectedObject,
  ObjectStorage,
  PresignedUploadRequest,
  PresignedUploadResult,
} from './storage.types.js';

const DEFAULT_PRESIGN_EXPIRES_IN_SECONDS = 900;

interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

function readS3Config(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint,
    region: process.env.S3_REGION?.trim() || 'auto',
    bucket,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  };
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const record = error as {
    name?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  };
  return (
    record.name === 'NotFound' ||
    record.name === 'NoSuchKey' ||
    record.$metadata?.httpStatusCode === 404
  );
}

@Injectable()
export class S3StorageService implements ObjectStorage {
  private client: S3Client | null = null;
  private config: S3Config | null = null;

  private getClientAndBucket(): { client: S3Client; bucket: string } {
    if (!this.config) {
      this.config = readS3Config();
    }
    if (!this.config) {
      throw new ServiceUnavailableException({
        code: 'STORAGE_NOT_CONFIGURED',
        message: 'Le stockage objet S3 n’est pas configuré.',
        details: {},
      });
    }

    if (!this.client) {
      this.client = new S3Client({
        endpoint: this.config.endpoint,
        region: this.config.region,
        forcePathStyle: this.config.forcePathStyle,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
          accessKeyId: this.config.accessKeyId,
          secretAccessKey: this.config.secretAccessKey,
        },
      });
    }

    return { client: this.client, bucket: this.config.bucket };
  }

  async createPresignedUpload(
    input: PresignedUploadRequest,
  ): Promise<PresignedUploadResult> {
    const { client, bucket } = this.getClientAndBucket();
    const expiresIn =
      input.expiresInSeconds ?? DEFAULT_PRESIGN_EXPIRES_IN_SECONDS;

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      ContentType: input.mimeType,
      ContentLength: input.sizeBytes,
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn });

    return {
      uploadUrl,
      storageKey: input.key,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
      requiredHeaders: {
        'Content-Type': input.mimeType,
      },
    };
  }

  async createPresignedDownload(
    key: string,
    expiresInSeconds = DEFAULT_PRESIGN_EXPIRES_IN_SECONDS,
  ): Promise<string> {
    const { client, bucket } = this.getClientAndBucket();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    });
    return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
  }

  async inspectObject(key: string): Promise<InspectedObject> {
    const { client, bucket } = this.getClientAndBucket();

    try {
      const head = await client.send(
        new HeadObjectCommand({ Bucket: bucket, Key: key }),
      );
      const getHeader = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          Range: 'bytes=0-15',
        }),
      );
      const headerBytes = getHeader.Body
        ? await getHeader.Body.transformToByteArray()
        : null;

      return {
        exists: true,
        sizeBytes: head.ContentLength ?? null,
        contentType: head.ContentType ?? null,
        headerBytes,
      };
    } catch (error) {
      if (isNotFoundError(error)) {
        return {
          exists: false,
          sizeBytes: null,
          contentType: null,
          headerBytes: null,
        };
      }

      throw error;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const { client, bucket } = this.getClientAndBucket();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
  }
}
