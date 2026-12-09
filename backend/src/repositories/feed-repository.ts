import type {
  FeedMeal,
  FeedResponse,
  Meal,
  ProfileSummary,
  UserMealsResponse,
} from '@bemeal/shared';
import { signedImageUrls } from '../lib/signed-url';
import { getBlockSets, type BlockSets } from './block-repository';
import { FeedLockedError } from './errors';
import { listFollowingIds } from './follow-repository';
import { likedMealIdsFor } from './like-repository';
import {
  getMeal,
  isDayUnlocked,
  listFeed,
  listLikedMealIds,
  listUserTimeline,
} from './meal-repository';
import { listProfiles, type ProfileRecord } from './profile-repository';

interface ViewerContext {
  userId: string;
  following: Set<string>;
  blockedByMe: Set<string>;
  blockingMe: Set<string>;
}

function fallbackProfile(userId: string): ProfileRecord {
  return {
    userId,
    handle: `user_${userId.slice(0, 8)}`,
    displayName: 'Table guest',
    bio: null,
    avatarKey: null,
    visibility: 'public',
    followerCount: 0,
    followingCount: 0,
    postCount: 0,
    createdAt: new Date(0).toISOString(),
  };
}

/**
 * The one visibility predicate. Every feed, profile, and grid path calls it so
 * a rule cannot be enforced in one place and forgotten in another.
 */
export function canViewMeal(meal: Meal, author: ProfileRecord, viewer: ViewerContext): boolean {
  if (meal.userId === viewer.userId) return true;
  if (viewer.blockedByMe.has(author.userId) || viewer.blockingMe.has(author.userId)) {
    return false;
  }
  const followsAuthor = viewer.following.has(author.userId);
  if (author.visibility === 'private') return followsAuthor;
  return meal.audience === 'public' || followsAuthor;
}

async function presentMeals(
  meals: Meal[],
  authors: Map<string, ProfileRecord>,
  liked: Set<string>,
): Promise<FeedMeal[]> {
  const imageUrls = await signedImageUrls(meals.map((meal) => meal.imageKey));
  const authorProfiles = meals.map(
    (meal) => authors.get(meal.userId) ?? fallbackProfile(meal.userId),
  );
  const avatarUrls = await signedImageUrls(authorProfiles.map((author) => author.avatarKey));

  return meals.map((meal, index) => {
    const author = authorProfiles[index]!;
    const avatarKey = author.avatarKey;
    const summary: ProfileSummary = {
      userId: author.userId,
      handle: author.handle,
      displayName: author.displayName,
      avatarUrl: (avatarKey && avatarUrls.get(avatarKey)) || null,
    };

    const { imageKey: _imageKey, deleting: _deleting, ...presented } = meal;
    return {
      ...presented,
      likedByMe: liked.has(meal.mealId),
      imageUrl: imageUrls.get(meal.imageKey) ?? '',
      author: summary,
    };
  });
}

/** Today's plates from the people this viewer follows, plus their own. */
export async function getFriendsFeed(userId: string, mealDate: string): Promise<FeedResponse> {
  if (!(await isDayUnlocked(userId, mealDate))) throw new FeedLockedError(mealDate);

  const [meals, following, blocks, liked] = await Promise.all([
    listFeed(mealDate),
    listFollowingIds(userId),
    getBlockSets(userId),
    listLikedMealIds(userId, mealDate),
  ]);

  const viewer: ViewerContext = {
    userId,
    following,
    blockedByMe: blocks.blockedByMe,
    blockingMe: blocks.blockingMe,
  };
  const candidates = meals.filter(
    (meal) => meal.userId === userId || viewer.following.has(meal.userId),
  );
  const authors = await listProfiles(candidates.map((meal) => meal.userId));
  const visible = candidates.filter((meal) =>
    canViewMeal(meal, authors.get(meal.userId) ?? fallbackProfile(meal.userId), viewer),
  );

  return {
    mealDate,
    unlocked: true,
    meals: await presentMeals(visible, authors, liked),
  };
}

/**
 * Today's public plates, ranked by likes. Private accounts cannot appear here
 * because both the account and the plate must be public.
 */
export async function getPopularFeed(userId: string, mealDate: string): Promise<FeedResponse> {
  if (!(await isDayUnlocked(userId, mealDate))) throw new FeedLockedError(mealDate);

  const [meals, blocks, liked] = await Promise.all([
    listFeed(mealDate),
    getBlockSets(userId),
    listLikedMealIds(userId, mealDate),
  ]);
  const viewer: ViewerContext = {
    userId,
    following: new Set(),
    blockedByMe: blocks.blockedByMe,
    blockingMe: blocks.blockingMe,
  };

  const authors = await listProfiles(meals.map((meal) => meal.userId));
  const publicMeals = meals.filter((meal) => {
    const author = authors.get(meal.userId) ?? fallbackProfile(meal.userId);
    return (
      author.visibility === 'public' &&
      meal.audience === 'public' &&
      canViewMeal(meal, author, viewer)
    );
  });

  publicMeals.sort((a, b) => b.likeCount - a.likeCount || b.createdAt.localeCompare(a.createdAt));

  return {
    mealDate,
    unlocked: true,
    meals: await presentMeals(publicMeals, authors, liked),
  };
}

/** True when this viewer is allowed to see the plate. Used by writes such as likes. */
export async function canViewMealForUser(
  viewerId: string,
  meal: Meal,
  blockSets?: BlockSets,
): Promise<boolean> {
  if (viewerId === meal.userId) return true;

  const [authors, following, blocks] = await Promise.all([
    listProfiles([meal.userId]),
    listFollowingIds(viewerId),
    blockSets ?? getBlockSets(viewerId),
  ]);
  const author = authors.get(meal.userId) ?? fallbackProfile(meal.userId);
  return canViewMeal(meal, author, {
    userId: viewerId,
    following,
    blockedByMe: blocks.blockedByMe,
    blockingMe: blocks.blockingMe,
  });
}

/**
 * One plate as a specific viewer sees it. Returns null for missing plates and
 * for plates the viewer is not allowed to see, so routes can answer both with a
 * single 404 and avoid leaking whether a private plate exists.
 */
export async function getMealForViewer(viewerId: string, mealId: string): Promise<FeedMeal | null> {
  const meal = await getMeal(mealId);
  if (!meal || !(await canViewMealForUser(viewerId, meal))) return null;

  const [authors, liked] = await Promise.all([
    listProfiles([meal.userId]),
    likedMealIdsFor(viewerId, [meal.mealId]),
  ]);
  const [presented] = await presentMeals([meal], authors, liked);
  return presented ?? null;
}

/** A profile grid. Private accounts return no plates unless the viewer follows. */
export async function getUserMeals(
  profile: ProfileRecord,
  viewerId: string,
): Promise<UserMealsResponse> {
  const [following, blocks] = await Promise.all([
    listFollowingIds(viewerId),
    getBlockSets(viewerId),
  ]);
  const viewer: ViewerContext = {
    userId: viewerId,
    following,
    blockedByMe: blocks.blockedByMe,
    blockingMe: blocks.blockingMe,
  };

  const isSelf = profile.userId === viewerId;
  const blocked = viewer.blockedByMe.has(profile.userId) || viewer.blockingMe.has(profile.userId);
  if (blocked) return { locked: true, meals: [], nextCursor: null };

  const allowed = isSelf || profile.visibility === 'public' || viewer.following.has(profile.userId);
  if (!allowed) return { locked: true, meals: [], nextCursor: null };

  const timeline = await listUserTimeline(profile.userId);
  const visible = timeline.filter((meal) => canViewMeal(meal, profile, viewer));
  const [authors, liked] = await Promise.all([
    listProfiles(visible.map((meal) => meal.userId)),
    likedMealIdsFor(
      viewerId,
      visible.map((meal) => meal.mealId),
    ),
  ]);
  authors.set(profile.userId, profile);

  return {
    locked: false,
    meals: await presentMeals(visible, authors, liked),
    nextCursor: null,
  };
}
