import { randomUUID } from 'node:crypto';
import {
  MEAL_SLOTS,
  mealSchema,
  type Meal,
  type MealAnalysis,
  type MealAudience,
  type MealSlot,
} from '@bemeal/shared';
import { Bemeal, DayEntity, LikeEntity, MealEntity } from '../entities';
import { isConditionalCheckFailure } from '../lib/conditional';
import { mealImageKey } from '../lib/images';
import { deleteMealComments } from './comment-repository';
import { deleteImage } from './upload-repository';
import { MealNotFoundError, SlotTakenError } from './errors';

export interface CreateMealInput {
  userId: string;
  mealDate: string;
  slot: MealSlot;
  caption?: string;
  audience: MealAudience;
}

// Newest first everywhere a list of plates is shown.
const byCreatedAtDesc = (a: Meal, b: Meal): number => b.createdAt.localeCompare(a.createdAt);

const toMeal = (item: unknown): Meal => mealSchema.parse(item);

/**
 * Strongly consistent read. Handlers that just wrote a meal should see it.
 * Feed queries via GSIs remain eventually consistent by DynamoDB's contract.
 */
export async function getMeal(mealId: string): Promise<Meal | null> {
  const { data } = await MealEntity.get({ mealId }).go({ consistent: true });
  return data ? toMeal(data) : null;
}

export async function getRequiredMeal(mealId: string): Promise<Meal> {
  const meal = await getMeal(mealId);
  if (!meal) throw new MealNotFoundError(mealId);
  return meal;
}

/**
 * Take ownership of an analysis job. Returns false when the meal is missing or
 * already being worked on, which is the normal case for redelivered SQS
 * messages. The conditional write is what keeps a duplicated event from paying
 * for Bedrock twice.
 */
export async function claimMealForAnalysis(mealId: string): Promise<boolean> {
  try {
    await MealEntity.update({ mealId })
      .set({ analysisStatus: 'in_progress' })
      .where(({ mealId, analysisStatus }, { eq, exists, notExists }) =>
        [
          exists(mealId),
          `(${[
            notExists(analysisStatus),
            eq(analysisStatus, 'pending'),
            eq(analysisStatus, 'failed'),
          ].join(' OR ')})`,
        ].join(' AND '),
      )
      .go();
    return true;
  } catch (error) {
    if (isConditionalCheckFailure(error)) return false;
    throw error;
  }
}

export async function saveMealAnalysis(mealId: string, analysis: MealAnalysis): Promise<void> {
  await MealEntity.update({ mealId })
    .set({
      analysis,
      analysisStatus: 'complete',
      analyzedAt: new Date().toISOString(),
    })
    .go();
}

/** One user's meals for one day, newest first. */
export async function listUserDayMeals(userId: string, mealDate: string): Promise<Meal[]> {
  const { data } = await MealEntity.query.userDay({ userId, mealDate }).go({ pages: 'all' });
  return data.map(toMeal).sort(byCreatedAtDesc);
}

export async function listFeedSlot(mealDate: string, slot: MealSlot): Promise<Meal[]> {
  const { data } = await MealEntity.query.feed({ mealDate, slot }).go({ pages: 'all' });
  return data.map(toMeal);
}

/** The whole day's feed. Three slot queries, merged newest first. */
export async function listFeed(mealDate: string): Promise<Meal[]> {
  const perSlot = await Promise.all(MEAL_SLOTS.map((slot) => listFeedSlot(mealDate, slot)));
  return perSlot.flat().sort(byCreatedAtDesc);
}

/** A user's latest plates across days, newest first. */
export async function listUserTimeline(userId: string, limit = 60): Promise<Meal[]> {
  const { data } = await MealEntity.query.userTimeline({ userId }).go({ limit, order: 'desc' });
  return data.map(toMeal).sort(byCreatedAtDesc);
}

/**
 * The unlock gate, read strongly consistently. The business rule lives here,
 * not in the UI: posting one meal opens that user's feed for the date.
 */
export async function isDayUnlocked(userId: string, mealDate: string): Promise<boolean> {
  const { data } = await DayEntity.get({ userId, mealDate }).go({ consistent: true });
  return data !== null;
}

/**
 * The caller's likes for the day, used to fill likedByMe. One GSI3 query covers
 * the whole feed, so this does not grow with the number of plates.
 */
export async function listLikedMealIds(userId: string, mealDate: string): Promise<Set<string>> {
  try {
    const { data } = await LikeEntity.query.byUser({ userId, mealDate }).go({ pages: 'all' });
    return new Set(data.map((like) => like.mealId));
  } catch (error) {
    // Likes are decoration on top of the table. A brand-new or rebuilding GSI
    // must never be able to take the feed down; show plates with no heart state
    // until the index is readable again.
    console.warn('liked_meals_unavailable', { userId, mealDate, error });
    return new Set();
  }
}

/**
 * Claim the slot and write the meal + day unlock in one transaction. The
 * DaySlot create condition is what enforces "one meal per slot"; a canceled
 * transaction means another request got there first.
 */
export async function createMeal(input: CreateMealInput): Promise<Meal> {
  const mealId = randomUUID();
  const createdAt = new Date().toISOString();
  const record = {
    mealId,
    userId: input.userId,
    mealDate: input.mealDate,
    slot: input.slot,
    imageKey: mealImageKey(input.userId, input.mealDate, mealId),
    ...(input.caption !== undefined ? { caption: input.caption } : {}),
    createdAt,
    analysisStatus: 'pending' as const,
    likeCount: 0,
    audience: input.audience,
  };

  const result = await Bemeal.transaction
    .write(({ Meal, Day, DaySlot, User }) => [
      Meal.put(record).commit(),
      Day.put({ userId: input.userId, mealDate: input.mealDate }).commit(),
      DaySlot.create({
        userId: input.userId,
        mealDate: input.mealDate,
        slot: input.slot,
        mealId,
        createdAt,
      }).commit(),
      User.update({ userId: input.userId }).add({ postCount: 1 }).commit(),
    ])
    .go();

  if (result.canceled) throw new SlotTakenError(input.mealDate, input.slot);
  return mealSchema.parse(record);
}

/** Author-only, enforced by the route. */
export async function updateMeal(
  mealId: string,
  patch: { caption?: string | null; audience?: MealAudience },
): Promise<Meal> {
  const changes: Record<string, unknown> = {};
  if (patch.caption !== undefined) changes.caption = patch.caption || null;
  if (patch.audience !== undefined) changes.audience = patch.audience;

  if (Object.keys(changes).length > 0) {
    await MealEntity.update({ mealId })
      .set(changes as never)
      .go();
  }
  return getRequiredMeal(mealId);
}

/** Deletes the plate, its comments and likes, and the stored image. */
export async function deleteMeal(mealId: string): Promise<void> {
  const meal = await getRequiredMeal(mealId);
  // Close the thread before draining it. If cleanup fails, the owner can retry
  // against the same meal and finish deleting the comments that remain.
  try {
    await MealEntity.patch({ mealId }).set({ deleting: true }).go();
  } catch (error) {
    if (isConditionalCheckFailure(error)) throw new MealNotFoundError(mealId);
    throw error;
  }
  await deleteMealComments(mealId);

  const { data: likes } = await LikeEntity.query.primary({ mealId }).go({ pages: 'all' });

  if (likes.length > 0) {
    await LikeEntity.delete(likes.map((like) => ({ mealId, userId: like.userId }))).go();
  }

  const result = await Bemeal.transaction
    .write(({ Meal, DaySlot, User }) => [
      Meal.remove({ mealId }).commit(),
      // Free the slot so the author can post it again today.
      DaySlot.delete({
        userId: meal.userId,
        mealDate: meal.mealDate,
        slot: meal.slot,
      }).commit(),
      User.update({ userId: meal.userId }).subtract({ postCount: 1 }).commit(),
    ])
    .go();

  if (result.canceled) {
    if (result.data[0]?.code === 'ConditionalCheckFailed') throw new MealNotFoundError(mealId);
    throw new Error('Plate deletion transaction was canceled.');
  }
  await deleteImage(meal.imageKey);
}
