import { IMAGE_PREFIX } from '@bemeal/shared';

/**
 * S3 key for a meal photo. CloudFront serves the same path at
 * /meals/{userId}/{date}/{mealId}.jpg .
 */
export const mealImageKey = (
  userId: string,
  mealDate: string,
  mealId: string,
  extension = 'jpg',
): string => `${IMAGE_PREFIX}/${userId}/${mealDate}/${mealId}.${extension}`;

// Extract a meal id from an S3 image key. Returns null if the key is not in the expected format.
export function mealIdFromImageKey(key: string): string | null {
  const filename = key.split('/').at(-1);
  if (!filename) return null;
  const [mealId] = filename.split('.');
  return mealId ? mealId : null;
}
