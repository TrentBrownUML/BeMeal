import { createMealRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { config } from '../../lib/config';
import { errorResponse, json, parseJsonBody } from '../../lib/http';
import { dateInTimezone } from '../../lib/time';
import type { RouteHandler } from '../../lib/types';
import { SlotTakenError, createMeal, createMealUploadUrl, ensureProfile } from '../../repositories';

/**
 * Reserves a meal slot and returns a short-lived presigned PUT. The client
 * uploads the compressed photo straight to S3, then calls /complete.
 */
export const createMealRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const body = parseJsonBody(event.body, createMealRequestSchema);
  const mealDate = dateInTimezone(config.appTimezone);
  const caption = body.caption?.trim();
  const profile = await ensureProfile(auth.userId, auth.email);

  // A private account cannot post publicly, even if a client asks.
  const audience = profile.visibility === 'private' ? 'friends' : (body.audience ?? 'public');

  try {
    const meal = await createMeal({
      userId: auth.userId,
      mealDate,
      slot: body.slot,
      audience,
      ...(caption ? { caption } : {}),
    });
    const upload = await createMealUploadUrl(meal.imageKey);

    return json(201, {
      mealId: meal.mealId,
      imageKey: meal.imageKey,
      uploadUrl: upload.uploadUrl,
      expiresIn: upload.expiresIn,
    });
  } catch (error) {
    if (error instanceof SlotTakenError) {
      return errorResponse(409, 'slot_taken', error.message);
    }
    throw error;
  }
};
