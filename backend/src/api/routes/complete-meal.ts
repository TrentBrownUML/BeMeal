import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import { MealNotFoundError, getRequiredMeal } from '../../repositories';

/**
 * Called after the browser finishes its PUT to S3. Confirms the reservation
 * belongs to the caller; the S3 event starts analysis on its own.
 */
export const completeMealRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const mealId = event.pathParameters?.mealId;

  if (!mealId) {
    throw new HttpError(400, 'invalid_request', 'A meal id is required.');
  }

  try {
    const meal = await getRequiredMeal(mealId);
    if (meal.userId !== auth.userId) {
      throw new HttpError(403, 'forbidden', 'This meal belongs to someone else.');
    }
    return json(200, { mealId: meal.mealId, imageKey: meal.imageKey });
  } catch (error) {
    if (error instanceof MealNotFoundError) {
      throw new HttpError(404, 'meal_not_found', error.message);
    }
    throw error;
  }
};
