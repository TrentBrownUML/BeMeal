import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * Daily unlock marker. Written at the same time as a meal. Allows feed access.
 *
 * pk=USER#<sub>  sk=DAY#<YYYY-MM-DD>
 */
export const DayEntity = new Entity(
  {
    model: { entity: 'day', version: '1', service: 'bemeal' },
    attributes: {
      userId: { type: 'string', required: true },
      mealDate: {
        type: 'string',
        required: true,
        validate: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
      },
      unlockedAt: {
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
          composite: ['userId'],
          template: 'USER#${userId}',
        },
        sk: {
          field: 'sk',
          casing: 'none',
          composite: ['mealDate'],
          template: 'DAY#${mealDate}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
