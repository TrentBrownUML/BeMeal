import { getAuthContext } from '../../lib/auth';
import { HttpError, json } from '../../lib/http';
import { toProfileSummary } from '../../lib/profile-view';
import type { RouteHandler } from '../../lib/types';
import {
  BlockedError,
  CannotFollowSelfError,
  ProfileNotFoundError,
  acceptFollowRequest,
  declineFollowRequest,
  ensureProfile,
  followUser,
  getRequiredProfileByHandle,
  listFollowerIds,
  listFollowingIds,
  listProfiles,
  listRequestIds,
  unfollowUser,
} from '../../repositories';

function requireHandle(event: Parameters<RouteHandler>[0]): string {
  const handle = event.pathParameters?.handle;
  if (!handle) throw new HttpError(400, 'invalid_request', 'A handle is required.');
  return handle;
}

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

async function summarize(userIds: string[]) {
  const profiles = await listProfiles(userIds);
  const found = userIds
    .map((userId) => profiles.get(userId))
    .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile));
  return Promise.all(found.map(toProfileSummary));
}

export const followRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);
  const target = await targetFor(requireHandle(event));
  try {
    return json(200, await followUser(auth.userId, target.userId));
  } catch (error) {
    if (error instanceof CannotFollowSelfError) {
      throw new HttpError(400, 'cannot_follow_self', error.message);
    }
    if (error instanceof BlockedError) {
      throw new HttpError(403, 'blocked', error.message);
    }
    throw error;
  }
};

export const unfollowRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);
  const target = await targetFor(requireHandle(event));
  if (target.userId === auth.userId) {
    throw new HttpError(400, 'cannot_follow_self', 'You cannot unfollow yourself.');
  }
  return json(200, await unfollowUser(auth.userId, target.userId));
};

export const followRequestsRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const requesters = await listRequestIds(auth.userId);
  return json(200, { requests: await summarize(requesters) });
};

export const acceptFollowRequestRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);
  const requester = await targetFor(requireHandle(event));
  await acceptFollowRequest(auth.userId, requester.userId);
  return json(200, { accepted: true });
};

export const declineFollowRequestRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const requester = await targetFor(requireHandle(event));
  await declineFollowRequest(auth.userId, requester.userId);
  return json(200, { declined: true });
};

export const followersRoute: RouteHandler = async (event) => {
  const profile = await targetFor(requireHandle(event));
  const ids = await listFollowerIds(profile.userId);
  return json(200, { users: await summarize(ids), nextCursor: null });
};

export const followingRoute: RouteHandler = async (event) => {
  const profile = await targetFor(requireHandle(event));
  const ids = [...(await listFollowingIds(profile.userId))];
  return json(200, { users: await summarize(ids), nextCursor: null });
};
