import { getAuthContext } from '../../lib/auth';
import { config } from '../../lib/config';
import { errorResponse, json } from '../../lib/http';
import { dateInTimezone } from '../../lib/time';
import type { RouteHandler } from '../../lib/types';
import { FeedLockedError, getFeed as loadFeed } from '../../repositories';

/**
 * The unlock gate lives here, not in the UI. Posting one meal creates the
 * DAY#<date> marker that lets this query through for the rest of the day.
 */
export const getFeed: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const mealDate = dateInTimezone(config.appTimezone);

  try {
    return json(200, await loadFeed(auth.userId, mealDate));
  } catch (error) {
    if (error instanceof FeedLockedError) {
      return errorResponse(403, 'feed_locked', error.message);
    }
    throw error;
  }
};
