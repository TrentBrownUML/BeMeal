import { randomUUID } from 'node:crypto';
import { MEAL_SLOTS, mealSchema, type Meal, type MealSlot } from '@bemeal/shared';
import { Bemeal, DayEntity, MealEntity } from '../entities';
import { mealImageKey } from '../lib/images';
import { FeedLockedError, MealNotFoundError, SlotTakenError } from './errors';

export interface CreateMealInput {
  userId: string;
  mealDate: string;
  slot: MealSlot;
  caption?: string;
}

export interface Feed {
  mealDate: string;
  unlocked: boolean;
  meals: Meal[];
}

const byCreatedAt = (a: Meal, b: Meal): number => a.createdAt.localeCompare(b.createdAt);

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

/** One user's meals for one day, oldest first. */
export async function listUserDayMeals(userId: string, mealDate: string): Promise<Meal[]> {
  const { data } = await MealEntity.query.userDay({ userId, mealDate }).go({ pages: 'all' });
  return data.map(toMeal).sort(byCreatedAt);
}

export async function listFeedSlot(mealDate: string, slot: MealSlot): Promise<Meal[]> {
  const { data } = await MealEntity.query.feed({ mealDate, slot }).go({ pages: 'all' });
  return data.map(toMeal);
}

/** The whole day's feed. Three slot queries, merged chronologically. */
export async function listFeed(mealDate: string): Promise<Meal[]> {
  const perSlot = await Promise.all(MEAL_SLOTS.map((slot) => listFeedSlot(mealDate, slot)));
  return perSlot.flat().sort(byCreatedAt);
}

/**
 * The unlock gate, read strongly consistently. The business rule lives here,
 * not in the UI: posting one meal opens that user's feed for the date.
 */
export async function isDayUnlocked(userId: string, mealDate: string): Promise<boolean> {
  const { data } = await DayEntity.get({ userId, mealDate }).go({ consistent: true });
  return data !== null;
}

export async function getFeed(userId: string, mealDate: string): Promise<Feed> {
  if (!(await isDayUnlocked(userId, mealDate))) throw new FeedLockedError(mealDate);
  return { mealDate, unlocked: true, meals: await listFeed(mealDate) };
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
  };

  const result = await Bemeal.transaction
    .write(({ Meal, Day, DaySlot }) => [
      Meal.put(record).commit(),
      Day.put({ userId: input.userId, mealDate: input.mealDate }).commit(),
      DaySlot.create({
        userId: input.userId,
        mealDate: input.mealDate,
        slot: input.slot,
        mealId,
        createdAt,
      }).commit(),
    ])
    .go();

  if (result.canceled) throw new SlotTakenError(input.mealDate, input.slot);
  return mealSchema.parse(record);
}
