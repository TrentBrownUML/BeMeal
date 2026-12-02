import { updateMealRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { HttpError, json, parseJsonBody } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import { MealNotFoundError, deleteMeal, getRequiredMeal, updateMeal } from '../../repositories';
import { signedImageUrl } from '../../lib/signed-url';
import { toProfileSummary } from '../../lib/profile-view';
import { getRequiredUserProfile } from '../../repositories';

export const updateMealRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const mealId = event.pathParameters?.mealId;
  if (!mealId) throw new HttpError(400, 'invalid_request', 'A meal id is required.');

  try {
    const meal = await getRequiredMeal(mealId);
    if (meal.userId !== auth.userId) {
      throw new HttpError(403, 'forbidden', 'This plate belongs to someone else.');
    }
    const body = parseJsonBody(event.body, updateMealRequestSchema);
    const authorProfile = await getRequiredUserProfile(auth.userId);
    const audience = authorProfile.visibility === 'private' ? 'friends' : body.audience;
    const updated = await updateMeal(mealId, {
      ...(body.caption !== undefined ? { caption: body.caption } : {}),
      ...(audience !== undefined ? { audience } : {}),
    });
    const author = await getRequiredUserProfile(updated.userId);
    return json(200, {
      meal: {
        ...updated,
        imageUrl: (await signedImageUrl(updated.imageKey)) ?? '',
        author: await toProfileSummary(author),
        likedByMe: false,
      },
    });
  } catch (error) {
    if (error instanceof MealNotFoundError) {
      throw new HttpError(404, 'meal_not_found', error.message);
    }
    throw error;
  }
};

export const deleteMealRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const mealId = event.pathParameters?.mealId;
  if (!mealId) throw new HttpError(400, 'invalid_request', 'A meal id is required.');

  try {
    const meal = await getRequiredMeal(mealId);
    if (meal.userId !== auth.userId) {
      throw new HttpError(403, 'forbidden', 'This plate belongs to someone else.');
    }
    await deleteMeal(mealId);
    return json(200, { deleted: true });
  } catch (error) {
    if (error instanceof MealNotFoundError) {
      throw new HttpError(404, 'meal_not_found', error.message);
    }
    throw error;
  }
};
