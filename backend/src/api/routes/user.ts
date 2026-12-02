import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import { toUserProfile } from '../../lib/profile-view';
import type { RouteHandler } from '../../lib/types';
import {
  ProfileNotFoundError,
  getFollowState,
  getRequiredProfileByHandle,
  isBlockedEitherWay,
} from '../../repositories';

export const userRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const handle = event.pathParameters?.handle;
  if (!handle) throw new HttpError(400, 'invalid_request', 'A handle is required.');

  try {
    const profile = await getRequiredProfileByHandle(handle);
    if (await isBlockedEitherWay(auth.userId, profile.userId)) {
      throw new HttpError(404, 'profile_not_found', 'That account is not available.');
    }
    const isSelf = profile.userId === auth.userId;
    const followState = await getFollowState(auth.userId, profile.userId);
    return json(200, await toUserProfile(profile, { isSelf, followState }));
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      throw new HttpError(404, 'profile_not_found', error.message);
    }
    throw error;
  }
};
