import { randomUUID } from 'node:crypto';
import { avatarCompleteRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { HttpError, json, parseJsonBody } from '../../lib/http';
import { toUserProfile } from '../../lib/profile-view';
import type { RouteHandler } from '../../lib/types';
import { createImageUploadUrl, ensureProfile, setAvatarKey } from '../../repositories';

const avatarPrefix = (userId: string) => `avatars/${userId}/`;

/** A fresh key per upload avoids stale caches when the picture changes. */
export const avatarUploadRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);

  const key = `${avatarPrefix(auth.userId)}${randomUUID()}.jpg`;
  const upload = await createImageUploadUrl(key);

  return json(200, { key, uploadUrl: upload.uploadUrl, expiresIn: upload.expiresIn });
};

export const avatarCompleteRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const body = parseJsonBody(event.body, avatarCompleteRequestSchema);

  if (!body.key.startsWith(avatarPrefix(auth.userId))) {
    throw new HttpError(403, 'forbidden', 'That upload does not belong to you.');
  }

  const profile = await setAvatarKey(auth.userId, body.key);
  return json(200, await toUserProfile(profile, { isSelf: true, followState: 'self' }));
};
