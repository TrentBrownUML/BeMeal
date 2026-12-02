import { getAuthContext } from '../../lib/auth';
import { json } from '../../lib/http';
import { toUserProfile } from '../../lib/profile-view';
import type { RouteHandler } from '../../lib/types';
import { ensureProfile } from '../../repositories';

/** Ensures the profile exists, then returns the caller's own account. */
export const me: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const profile = await ensureProfile(auth.userId, auth.email);
  return json(200, await toUserProfile(profile, { isSelf: true, followState: 'self' }));
};
