import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentStorage } from './document-storage';

/**
 * Settings: DOCUMENTS_BUCKET (required) names a bucket separate from receipts;
 * DOCUMENTS_KMS_KEY_ID (optional) selects SSE-KMS, otherwise SSE-S3 (AES256).
 */
@Injectable()
export class S3DocumentStorage extends DocumentStorage {
  private readonly client: S3Client;

  constructor(private readonly config: ConfigService) {
    super();
    this.client = new S3Client({
      region: config.get<string>('AWS_REGION', 'us-east-1'),
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const kmsKeyId = this.config.get<string>('DOCUMENTS_KMS_KEY_ID');
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket(),
        Key: key,
        Body: body,
        ContentType: contentType,
        ServerSideEncryption: kmsKeyId ? 'aws:kms' : 'AES256',
        ...(kmsKeyId ? { SSEKMSKeyId: kmsKeyId } : {}),
      }),
    );
  }

  async get(key: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket(), Key: key }),
    );
    if (!res.Body) throw new Error('Stored document has no body');
    return Buffer.from(await res.Body.transformToByteArray());
  }

  async remove(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket(), Key: key }),
    );
  }

  private bucket(): string {
    const bucket = this.config.get<string>('DOCUMENTS_BUCKET');
    if (!bucket) throw new Error('DOCUMENTS_BUCKET is not set');
    return bucket;
  }
}
