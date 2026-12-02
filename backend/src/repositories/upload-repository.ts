import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../lib/config';

const s3 = new S3Client({});

export interface UploadTicket {
  uploadUrl: string;
  expiresIn: number;
}

/**
 * Presigned PUT for a meal photo. The key is chosen by the repository layer so
 * clients can never write outside their own `meals/<userId>/<date>/` prefix.
 */
export async function createMealUploadUrl(
  imageKey: string,
  contentType = 'image/jpeg',
): Promise<UploadTicket> {
  if (!config.imageBucket) {
    throw new Error('IMAGE_BUCKET is not configured.');
  }

  const command = new PutObjectCommand({
    Bucket: config.imageBucket,
    Key: imageKey,
    ContentType: contentType,
  });

  return {
    uploadUrl: await getSignedUrl(s3, command, { expiresIn: config.uploadUrlTtlSeconds }),
    expiresIn: config.uploadUrlTtlSeconds,
  };
}
