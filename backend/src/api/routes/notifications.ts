import { markNotificationsReadRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { json, parseJsonBody } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import {
  ensureProfile,
  listNotifications,
  markNotificationsRead,
  unreadNotificationCount,
} from '../../repositories';

export const notificationsRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);

  const rawLimit = event.queryStringParameters?.limit;
  const parsed = rawLimit ? Number(rawLimit) : undefined;
  const limit = parsed !== undefined && Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;

  return json(200, await listNotifications(auth.userId, limit));
};

export const unreadNotificationCountRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);
  return json(200, { count: await unreadNotificationCount(auth.userId) });
};

export const markNotificationsReadRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  await ensureProfile(auth.userId, auth.email);

  const body = event.body ? parseJsonBody(event.body, markNotificationsReadRequestSchema) : {};
  return json(200, await markNotificationsRead(auth.userId, body.through));
};
