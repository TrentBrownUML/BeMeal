import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * One person's like of one plate. Positive-only: there is no dislike entity and
 * no negative counter.
 *
 *   pk=MEAL#<mealId>         sk=USER#<userId>
 *   gsi3pk=USER#<sub>#<date> gsi3sk=MEAL#<mealId>
 *
 * The primary key makes "did this person like this plate?" a single GetItem and
 * the create condition makes liking idempotent. GSI3 answers "which plates did
 * this person like today?" in one query, which is how the feed fills likedByMe.
 */
export const LikeEntity = new Entity(
  {
    model: { entity: 'like', version: '1', service: 'bemeal' },
    attributes: {
      mealId: { type: 'string', required: true },
      userId: { type: 'string', required: true },
      mealDate: {
        type: 'string',
        required: true,
        validate: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
      },
      createdAt: {
        type: 'string',
        required: true,
        readOnly: true,
        default: () => new Date().toISOString(),
      },
    },
    indexes: {
      primary: {
        pk: {
          field: 'pk',
          casing: 'none',
          composite: ['mealId'],
          template: 'MEAL#${mealId}',
        },
        sk: {
          field: 'sk',
          casing: 'none',
          composite: ['userId'],
          template: 'USER#${userId}',
        },
      },
      byUser: {
        index: 'gsi3',
        projection: 'all',
        pk: {
          field: 'gsi3pk',
          casing: 'none',
          composite: ['userId', 'mealDate'],
          template: 'USER#${userId}#${mealDate}',
        },
        sk: {
          field: 'gsi3sk',
          casing: 'none',
          composite: ['mealId'],
          template: 'MEAL#${mealId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
