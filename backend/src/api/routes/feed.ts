import { getAuthContext } from '../../lib/auth';
import { config } from '../../lib/config';
import { errorResponse, json } from '../../lib/http';
import { dateInTimezone } from '../../lib/time';
import type { RouteHandler } from '../../lib/types';
import { FeedLockedError, ensureProfile, getFriendsFeed, getPopularFeed } from '../../repositories';

async function feedFor(event: Parameters<RouteHandler>[0], popular: boolean) {
  const auth = getAuthContext(event);
  const mealDate = dateInTimezone(config.appTimezone);

  await ensureProfile(auth.userId, auth.email);

  try {
    return json(
      200,
      popular
        ? await getPopularFeed(auth.userId, mealDate)
        : await getFriendsFeed(auth.userId, mealDate),
    );
  } catch (error) {
    if (error instanceof FeedLockedError) {
      return errorResponse(403, 'feed_locked', error.message);
    }
    throw error;
  }
}

export const feedRoute: RouteHandler = (event) => feedFor(event, false);
export const friendsFeedRoute: RouteHandler = (event) => feedFor(event, false);
export const popularFeedRoute: RouteHandler = (event) => feedFor(event, true);
