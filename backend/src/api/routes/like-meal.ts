import { getAuthContext } from '../../lib/auth';
import { config } from '../../lib/config';
import { HttpError, json } from '../../lib/http';
import { dateInTimezone } from '../../lib/time';
import type { RouteHandler } from '../../lib/types';
import {
  MealNotFoundError,
  addLike,
  canViewMealForUser,
  getRequiredMeal,
  isDayUnlocked,
  removeLike,
  type LikeState,
} from '../../repositories';

/**
 * Liking follows the same gate as reading: you have to be at the table today.
 * Both directions are idempotent, so a double tap is safe.
 */
async function requireSeat(userId: string): Promise<void> {
  const mealDate = dateInTimezone(config.appTimezone);
  if (!(await isDayUnlocked(userId, mealDate))) {
    throw new HttpError(
      403,
      'feed_locked',
      'Share a plate today before liking what is on the table.',
    );
  }
}

function withMealId(change: (userId: string, mealId: string) => Promise<LikeState>): RouteHandler {
  return async (event) => {
    const auth = getAuthContext(event);
    const mealId = event.pathParameters?.mealId;

    if (!mealId) {
      throw new HttpError(400, 'invalid_request', 'A meal id is required.');
    }

    await requireSeat(auth.userId);

    try {
      return json(200, await change(auth.userId, mealId));
    } catch (error) {
      if (error instanceof MealNotFoundError) {
        throw new HttpError(404, 'meal_not_found', error.message);
      }
      throw error;
    }
  };
}

async function likeVisibleMeal(userId: string, mealId: string): Promise<LikeState> {
  const meal = await getRequiredMeal(mealId);
  if (!(await canViewMealForUser(userId, meal))) throw new MealNotFoundError(mealId);
  return addLike(userId, mealId);
}

export const likeMealRoute = withMealId(likeVisibleMeal);
export const unlikeMealRoute = withMealId(removeLike);
