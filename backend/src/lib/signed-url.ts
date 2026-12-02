import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from './config';

const s3 = new S3Client({});

// Long enough for a session, short enough that a leaked URL dies quickly.
const IMAGE_URL_TTL_SECONDS = 60 * 60;

/**
 * Images are private in S3. Every response that exposes a photo signs a GET for
 * the caller who was authorized to see it; clients never construct image URLs.
 */
export async function signedImageUrl(key: string | null | undefined): Promise<string | null> {
  if (!key || !config.imageBucket) return null;
  try {
    return await getSignedUrl(s3, new GetObjectCommand({ Bucket: config.imageBucket, Key: key }), {
      expiresIn: IMAGE_URL_TTL_SECONDS,
    });
  } catch (error) {
    console.warn('image_signing_failed', { key, error });
    return null;
  }
}

export async function signedImageUrls(
  keys: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  const entries = await Promise.all(
    unique.map(async (key) => [key, await signedImageUrl(key)] as const),
  );
  return new Map(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1])));
}
