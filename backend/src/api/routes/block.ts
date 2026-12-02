import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import {
  ProfileNotFoundError,
  blockUser,
  getRequiredProfileByHandle,
  listBlockedIds,
  listProfiles,
  removeFollowsBetween,
  unblockUser,
} from '../../repositories';
import { toProfileSummary } from '../../lib/profile-view';

async function targetFor(handle: string) {
  try {
    return await getRequiredProfileByHandle(handle);
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      throw new HttpError(404, 'profile_not_found', error.message);
    }
    throw error;
  }
}

export const blockRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const target = await targetFor(event.pathParameters?.handle ?? '');
  if (target.userId === auth.userId) {
    throw new HttpError(400, 'invalid_request', 'You cannot block yourself.');
  }
  await blockUser(auth.userId, target.userId);
  await removeFollowsBetween(auth.userId, target.userId);
  return json(200, { blocked: true });
};

export const unblockRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const target = await targetFor(event.pathParameters?.handle ?? '');
  await unblockUser(auth.userId, target.userId);
  return json(200, { blocked: false });
};

export const blockedListRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const ids = await listBlockedIds(auth.userId);
  const profiles = await listProfiles(ids);
  const users = await Promise.all(
    ids
      .map((id) => profiles.get(id))
      .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile))
      .map(toProfileSummary),
  );
  return json(200, { users });
};
