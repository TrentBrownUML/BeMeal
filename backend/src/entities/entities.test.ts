import { describe, expect, it } from 'vitest';
import {
  Bemeal,
  DayEntity,
  DaySlotEntity,
  MealEntity,
  NotificationEntity,
  SavedRecipeEntity,
  UserEntity,
} from './index';

describe('electrodb entities', () => {
  it('writes the documented meal key layout', () => {
    const { Item } = MealEntity.put({
      mealId: 'meal-1',
      userId: 'user-1',
      mealDate: '2026-12-01',
      slot: 'lunch',
      imageKey: 'meals/user-1/2026-12-01/meal-1.jpg',
      createdAt: '2026-12-01T12:00:00.000Z',
    }).params();

    expect(Item).toMatchObject({
      pk: 'MEAL#meal-1',
      sk: 'META',
      gsi1pk: 'FEED#2026-12-01#lunch',
      gsi1sk: 'MEAL#2026-12-01T12:00:00.000Z#meal-1',
      gsi2pk: 'USER#user-1#2026-12-01',
      gsi2sk: 'SLOT#lunch',
      analysisStatus: 'pending',
    });
  });

  it('builds a get by the primary key', () => {
    expect(MealEntity.get({ mealId: 'meal-1' }).params()).toMatchObject({
      Key: { pk: 'MEAL#meal-1', sk: 'META' },
    });
  });

  it('queries the feed through gsi1', () => {
    expect(MealEntity.query.feed({ mealDate: '2026-12-01', slot: 'lunch' }).params()).toMatchObject(
      {
        IndexName: 'gsi1',
        ExpressionAttributeValues: {
          ':pk': 'FEED#2026-12-01#lunch',
          ':sk1': 'MEAL#',
        },
      },
    );
  });

  it('scopes a user-day query to gsi2', () => {
    expect(
      MealEntity.query.userDay({ userId: 'user-1', mealDate: '2026-12-01' }).params(),
    ).toMatchObject({
      IndexName: 'gsi2',
      ExpressionAttributeValues: { ':pk': 'USER#user-1#2026-12-01', ':sk1': 'SLOT#' },
    });
  });

  it('uses the shared user partition for profile, day, and saved items', () => {
    expect(
      UserEntity.put({ userId: 'user-1', email: 'a@example.com' }).params().Item,
    ).toMatchObject({ pk: 'USER#user-1', sk: 'PROFILE' });
    expect(DayEntity.put({ userId: 'user-1', mealDate: '2026-12-01' }).params().Item).toMatchObject(
      { pk: 'USER#user-1', sk: 'DAY#2026-12-01' },
    );
    expect(
      SavedRecipeEntity.put({ userId: 'user-1', recipeId: 'recipe-1' }).params().Item,
    ).toMatchObject({ pk: 'USER#user-1', sk: 'SAVED#recipe-1' });
  });

  it('stores notifications on the recipient partition, sorted by time', () => {
    const params = NotificationEntity.create({
      userId: 'user-1',
      notificationId: 'notification-1',
      type: 'like',
      actorId: 'user-2',
      mealId: 'meal-1',
      mealSlot: 'lunch',
      createdAt: '2026-12-01T12:00:00.000Z',
    }).params();

    expect(params.Item).toMatchObject({
      pk: 'USER#user-1',
      sk: 'NOTIF#2026-12-01T12:00:00.000Z#notification-1',
      type: 'like',
      actorId: 'user-2',
    });
    expect(params.ConditionExpression).toContain('attribute_not_exists');
  });

  it('claims a slot with a conditional create', () => {
    const params = DaySlotEntity.create({
      userId: 'user-1',
      mealDate: '2026-12-01',
      slot: 'lunch',
      mealId: 'meal-1',
    }).params();

    expect(params.Item).toMatchObject({
      pk: 'USER#user-1#2026-12-01',
      sk: 'SLOT#lunch',
      mealId: 'meal-1',
    });
    expect(params.ConditionExpression).toContain('attribute_not_exists');
  });

  it('builds a meal + unlock transaction through the service', () => {
    const transaction = Bemeal.transaction
      .write(({ Meal, Day }) => [
        Meal.put({
          mealId: 'meal-1',
          userId: 'user-1',
          mealDate: '2026-12-01',
          slot: 'lunch',
          imageKey: 'meals/user-1/2026-12-01/meal-1.jpg',
          createdAt: '2026-12-01T12:00:00.000Z',
        }).commit(),
        Day.put({ userId: 'user-1', mealDate: '2026-12-01' }).commit(),
      ])
      .params();

    expect(transaction.TransactItems).toMatchObject([
      { Put: { Item: { pk: 'MEAL#meal-1', sk: 'META' } } },
      { Put: { Item: { pk: 'USER#user-1', sk: 'DAY#2026-12-01' } } },
    ]);
  });

  it('rejects values outside the shared meal-slot enum', () => {
    expect(() =>
      MealEntity.put({
        mealId: 'meal-2',
        userId: 'user-1',
        mealDate: '2026-12-01',
        // Deliberately invalid at runtime; the type would reject it at compile time.
        slot: 'brunch' as never,
        imageKey: 'meals/user-1/2026-12-01/meal-2.jpg',
      }).params(),
    ).toThrow(/not found in set of acceptable values/);
  });
});
