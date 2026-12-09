import { MEAL_SLOTS, NOTIFICATION_TYPES } from '@bemeal/shared';
import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * One inbox row for the recipient.
 *
 *   pk=USER#<recipientId>  sk=NOTIF#<createdAt>#<notificationId>
 *
 * Keeping notifications on the recipient's own partition makes the inbox a
 * single descending query. Read state lives on the user record as a timestamp
 * watermark, so opening the inbox is one write rather than one per row.
 */
export const NotificationEntity = new Entity(
  {
    model: { entity: 'notification', version: '1', service: 'bemeal' },
    attributes: {
      userId: { type: 'string', required: true },
      notificationId: { type: 'string', required: true },
      type: { type: [...NOTIFICATION_TYPES], required: true },
      actorId: { type: 'string', required: true },
      // Present for plate activity so the row can link back to the plate.
      mealId: { type: 'string', required: false },
      mealSlot: { type: [...MEAL_SLOTS], required: false },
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
          composite: ['userId'],
          template: 'USER#${userId}',
        },
        sk: {
          field: 'sk',
          casing: 'none',
          composite: ['createdAt', 'notificationId'],
          template: 'NOTIF#${createdAt}#${notificationId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
