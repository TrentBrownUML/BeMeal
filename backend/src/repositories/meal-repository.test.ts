import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import type { MealAnalysis } from '@bemeal/shared';
import { ddb } from '../lib/dynamo';
import {
  FeedLockedError,
  MealNotFoundError,
  SlotTakenError,
  claimMealForAnalysis,
  createMeal,
  getFeed,
  getMeal,
  getRequiredMeal,
  isDayUnlocked,
  listFeed,
  listUserDayMeals,
  saveMealAnalysis,
} from './index';

interface MockCommand {
  constructor: { name: string };
  input: {
    Key?: Record<string, string>;
    IndexName?: string;
    ConsistentRead?: boolean;
    ConditionExpression?: string;
    ExpressionAttributeValues?: Record<string, unknown>;
    TransactItems?: Array<{
      Put?: { Item?: Record<string, unknown>; ConditionExpression?: string };
    }>;
  };
}

const mealItem = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  pk: 'MEAL#meal-1',
  sk: 'META',
  __edb_e__: 'meal',
  __edb_v__: '1',
  mealId: 'meal-1',
  userId: 'user-1',
  mealDate: '2026-12-01',
  slot: 'lunch',
  imageKey: 'meals/user-1/2026-12-01/meal-1.jpg',
  createdAt: '2026-12-01T12:00:00.000Z',
  analysisStatus: 'pending',
  ...overrides,
});

const likeItem = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  pk: 'MEAL#lunch-meal',
  sk: 'USER#user-1',
  __edb_e__: 'like',
  __edb_v__: '1',
  mealId: 'lunch-meal',
  userId: 'user-1',
  mealDate: '2026-12-01',
  createdAt: '2026-12-01T12:05:00.000Z',
  ...overrides,
});

const dayItem = {
  pk: 'USER#user-1',
  sk: 'DAY#2026-12-01',
  __edb_e__: 'day',
  __edb_v__: '1',
  userId: 'user-1',
  mealDate: '2026-12-01',
  unlockedAt: '2026-12-01T12:00:00.000Z',
};

const mockSend = (handler: (command: MockCommand) => unknown) =>
  vi
    .spyOn(ddb, 'send')
    .mockImplementation(async (command) => handler(command as unknown as MockCommand) as never);

const firstCommand = (send: ReturnType<typeof mockSend>): MockCommand =>
  send.mock.calls[0]?.[0] as unknown as MockCommand;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('meal repository', () => {
  it('returns a stored meal without internal attributes', async () => {
    const send = mockSend(() => ({ Item: mealItem() }));

    const meal = await getMeal('meal-1');

    expect(meal).toMatchObject({
      mealId: 'meal-1',
      userId: 'user-1',
      mealDate: '2026-12-01',
      slot: 'lunch',
      analysisStatus: 'pending',
    });
    expect(meal).not.toHaveProperty('pk');
    expect(meal).not.toHaveProperty('__edb_v__');
    expect(firstCommand(send).input.ConsistentRead).toBe(true);
  });

  it('returns null for a missing meal and throws when required', async () => {
    mockSend(() => ({}));

    expect(await getMeal('missing')).toBeNull();
    await expect(getRequiredMeal('missing')).rejects.toBeInstanceOf(MealNotFoundError);
  });

  it('reads the unlock gate with a strongly consistent read', async () => {
    const send = mockSend(() => ({
      Item: {
        pk: 'USER#user-1',
        sk: 'DAY#2026-12-01',
        __edb_e__: 'day',
        __edb_v__: '1',
        userId: 'user-1',
        mealDate: '2026-12-01',
        unlockedAt: '2026-12-01T12:00:00.000Z',
      },
    }));

    await expect(isDayUnlocked('user-1', '2026-12-01')).resolves.toBe(true);
    expect(firstCommand(send).input.ConsistentRead).toBe(true);
  });

  it('merges the three slot queries chronologically', async () => {
    const send = mockSend((command) => {
      const pk = command.input.ExpressionAttributeValues?.[':pk'];
      if (pk === 'FEED#2026-12-01#breakfast') {
        return {
          Items: [
            mealItem({
              mealId: 'breakfast-meal',
              slot: 'breakfast',
              createdAt: '2026-12-01T08:00:00.000Z',
            }),
          ],
        };
      }
      if (pk === 'FEED#2026-12-01#lunch') {
        return {
          Items: [
            mealItem({
              mealId: 'lunch-meal',
              slot: 'lunch',
              createdAt: '2026-12-01T12:00:00.000Z',
            }),
          ],
        };
      }
      return { Items: [] };
    });

    const meals = await listFeed('2026-12-01');

    expect(meals.map((meal) => meal.mealId)).toEqual(['breakfast-meal', 'lunch-meal']);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('sorts a user-day query oldest first', async () => {
    mockSend(() => ({
      Items: [
        mealItem({ mealId: 'later', createdAt: '2026-12-01T12:00:00.000Z' }),
        mealItem({ mealId: 'earlier', createdAt: '2026-12-01T08:00:00.000Z' }),
      ],
    }));

    const meals = await listUserDayMeals('user-1', '2026-12-01');

    expect(meals.map((meal) => meal.mealId)).toEqual(['earlier', 'later']);
  });

  it('fills likedByMe from one like query and defaults an old meal to zero likes', async () => {
    mockSend((command) => {
      if (command.input.IndexName === 'gsi3') {
        return { Items: [likeItem({ mealId: 'lunch-meal' })] };
      }
      const pk = command.input.ExpressionAttributeValues?.[':pk'];
      if (pk === 'FEED#2026-12-01#lunch') {
        return { Items: [mealItem({ mealId: 'lunch-meal', slot: 'lunch' })] };
      }
      if (pk) return { Items: [] };
      return { Item: dayItem };
    });

    const feed = await getFeed('user-1', '2026-12-01');

    expect(feed.meals).toHaveLength(1);
    expect(feed.meals[0]).toMatchObject({
      mealId: 'lunch-meal',
      likedByMe: true,
      likeCount: 0,
    });
  });

  it('still returns the feed when the likes index is not readable', async () => {
    mockSend((command) => {
      if (command.input.IndexName === 'gsi3') {
        throw new Error('likes are unavailable');
      }
      const pk = command.input.ExpressionAttributeValues?.[':pk'];
      if (pk === 'FEED#2026-12-01#lunch') {
        return { Items: [mealItem({ mealId: 'lunch-meal', slot: 'lunch' })] };
      }
      if (pk) return { Items: [] };
      return { Item: dayItem };
    });

    const feed = await getFeed('user-1', '2026-12-01');

    expect(feed.meals).toHaveLength(1);
    expect(feed.meals[0]).toMatchObject({ mealId: 'lunch-meal', likedByMe: false });
  });

  it('refuses to return a feed that is still locked', async () => {
    mockSend(() => ({}));

    await expect(getFeed('user-1', '2026-12-01')).rejects.toBeInstanceOf(FeedLockedError);
  });

  it('creates a meal, day unlock, and slot claim in one transaction', async () => {
    const send = mockSend(() => ({}));

    const meal = await createMeal({
      userId: 'user-1',
      mealDate: '2026-12-01',
      slot: 'lunch',
      caption: 'tacos',
    });

    expect(meal).toMatchObject({
      userId: 'user-1',
      mealDate: '2026-12-01',
      slot: 'lunch',
      caption: 'tacos',
      analysisStatus: 'pending',
    });
    expect(meal.imageKey).toBe(`meals/user-1/2026-12-01/${meal.mealId}.jpg`);

    const items = firstCommand(send).input.TransactItems ?? [];
    expect(items.map((item) => item.Put?.Item?.sk)).toEqual([
      'META',
      'DAY#2026-12-01',
      'SLOT#lunch',
    ]);
    const slotClaim = items.find((item) => item.Put?.Item?.sk === 'SLOT#lunch');
    expect(slotClaim?.Put?.ConditionExpression).toContain('attribute_not_exists');
  });

  it('turns a canceled transaction into SlotTakenError', async () => {
    mockSend(() => {
      throw {
        CancellationReasons: [
          { Code: 'None' },
          { Code: 'None' },
          { Code: 'ConditionalCheckFailed' },
        ],
      };
    });

    await expect(
      createMeal({ userId: 'user-1', mealDate: '2026-12-01', slot: 'lunch' }),
    ).rejects.toBeInstanceOf(SlotTakenError);
  });

  it('claims a meal for analysis only while it exists and is not in progress', async () => {
    const send = mockSend(() => ({}));

    await expect(claimMealForAnalysis('meal-1')).resolves.toBe(true);

    const command = firstCommand(send);
    expect(command.input.ConditionExpression).toContain('attribute_exists(#mealId)');
    expect(command.input.ConditionExpression).toContain('attribute_not_exists(#analysisStatus)');
    expect(command.input.ExpressionAttributeValues).toMatchObject({
      ':analysisStatus_u0': 'in_progress',
      ':analysisStatus0': 'pending',
      ':analysisStatus1': 'failed',
    });
  });

  it('skips a meal that another worker already claimed', async () => {
    mockSend(() => {
      throw new ConditionalCheckFailedException({ message: 'condition failed', $metadata: {} });
    });

    await expect(claimMealForAnalysis('meal-1')).resolves.toBe(false);
  });

  it('saves the analysis and marks the meal complete', async () => {
    const send = mockSend(() => ({}));
    const analysis: MealAnalysis = {
      dishName: 'Tacos',
      cuisine: 'Mexican',
      mealSlotGuess: 'lunch',
      caloriesEstimate: 500,
      tags: ['tacos'],
      suggestion: 'Add salsa',
      confidence: 0.9,
      model: 'mock',
    };

    await saveMealAnalysis('meal-1', analysis);

    expect(firstCommand(send).input.ExpressionAttributeValues).toMatchObject({
      ':analysis_u0': analysis,
      ':analysisStatus_u0': 'complete',
    });
  });
});
