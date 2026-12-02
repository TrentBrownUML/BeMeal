import { updateProfileRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { HttpError, json, parseJsonBody } from '../../lib/http';
import { toUserProfile } from '../../lib/profile-view';
import type { RouteHandler } from '../../lib/types';
import { HandleTakenError, ensureProfile, updateProfile } from '../../repositories';

export const updateMeRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const body = parseJsonBody(event.body, updateProfileRequestSchema);

  await ensureProfile(auth.userId, auth.email);

  try {
    const profile = await updateProfile(auth.userId, body);
    return json(200, await toUserProfile(profile, { isSelf: true, followState: 'self' }));
  } catch (error) {
    if (error instanceof HandleTakenError) {
      throw new HttpError(409, 'handle_taken', error.message);
    }
    throw error;
  }
};
