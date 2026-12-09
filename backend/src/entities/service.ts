import { Service } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';
import { BlockEntity } from './block';
import { CommentEntity } from './comment';
import { DayEntity } from './day';
import { DaySlotEntity } from './day-slot';
import { FollowEntity } from './follow';
import { HandleEntity } from './handle';
import { LikeEntity } from './like';
import { MealEntity } from './meal';
import { NotificationEntity } from './notification';
import { ReportEntity } from './report';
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
    Handle: HandleEntity,
    Follow: FollowEntity,
    Block: BlockEntity,
    Report: ReportEntity,
    Day: DayEntity,
    DaySlot: DaySlotEntity,
    Meal: MealEntity,
    Comment: CommentEntity,
    Like: LikeEntity,
    Notification: NotificationEntity,
    SavedRecipe: SavedRecipeEntity,
  },
  { table: config.tableName, client: ddb },
);
