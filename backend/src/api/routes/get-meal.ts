import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import { getMealForViewer } from '../../repositories';

/**
 * One plate with its author and image URL. The same visibility predicate as the
 * feed and profile grid decides whether the plate exists for this viewer.
 */
export const getMealRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const mealId = event.pathParameters?.mealId;

  if (!mealId) {
    throw new HttpError(400, 'invalid_request', 'A meal id is required.');
  }

  const meal = await getMealForViewer(auth.userId, mealId);
  if (!meal) {
    throw new HttpError(404, 'meal_not_found', 'That plate is not available.');
  }

  return json(200, { meal });
};
