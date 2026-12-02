import { Service } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';
import { DayEntity } from './day';
import { DaySlotEntity } from './day-slot';
import { LikeEntity } from './like';
import { MealEntity } from './meal';
import { SavedRecipeEntity } from './saved-recipe';
import { UserEntity } from './user';

/**
 * Entity collection for cross-entity operations, primarily transactions.
 * A single-table write such as "create meal + unlock day" is expressed as:
 *
 *   Bemeal.transaction.write(({ Meal, Day }) => [
 *     Meal.put({ ... }).commit(),
 *     Day.put({ ... }).commit(),
 *   ]).go();
 */
export const Bemeal = new Service(
  {
    User: UserEntity,
    Day: DayEntity,
    DaySlot: DaySlotEntity,
    Meal: MealEntity,
    Like: LikeEntity,
    SavedRecipe: SavedRecipeEntity,
  },
  { table: config.tableName, client: ddb },
);
