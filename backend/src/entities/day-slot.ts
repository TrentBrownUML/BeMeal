import { MEAL_SLOTS } from '@bemeal/shared';
import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * Per-slot claim. Its presence means the user already posted that slot on that
 * date. Kept separate from the meal item so "one meal per slot" is enforced by
 * a conditional write instead of a racy GSI count.
 *
 *   pk=USER#<sub>#<date>  sk=SLOT#<slot>
 */
export const DaySlotEntity = new Entity(
  {
    model: { entity: 'daySlot', version: '1', service: 'bemeal' },
    attributes: {
      userId: { type: 'string', required: true },
      mealDate: {
        type: 'string',
        required: true,
        validate: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
      },
      slot: { type: MEAL_SLOTS, required: true },
      mealId: { type: 'string', required: true },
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
          composite: ['userId', 'mealDate'],
          template: 'USER#${userId}#${mealDate}',
        },
        sk: {
          field: 'sk',
          casing: 'none',
          composite: ['slot'],
          template: 'SLOT#${slot}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
