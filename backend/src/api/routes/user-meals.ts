import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import {
  ProfileNotFoundError,
  getRequiredProfileByHandle,
  getUserMeals,
  isBlockedEitherWay,
} from '../../repositories';

export const userMealsRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const handle = event.pathParameters?.handle;
  if (!handle) throw new HttpError(400, 'invalid_request', 'A handle is required.');

  try {
    const profile = await getRequiredProfileByHandle(handle);
    if (await isBlockedEitherWay(auth.userId, profile.userId)) {
      throw new HttpError(404, 'profile_not_found', 'That account is not available.');
    }
    return json(200, await getUserMeals(profile, auth.userId));
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      throw new HttpError(404, 'profile_not_found', error.message);
    }
    throw error;
  }
};
