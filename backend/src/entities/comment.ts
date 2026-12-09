import { Entity, type EntityItem } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/** pk=MEAL#<mealId>, sk=COMMENT#<timestamp_uuid> */
export const CommentEntity = new Entity(
  {
    model: { entity: 'comment', version: '1', service: 'bemeal' },
    attributes: {
      mealId: { type: 'string', required: true },
      commentId: { type: 'string', required: true },
      userId: { type: 'string', required: true, readOnly: true },
      text: { type: 'string', required: true },
      createdAt: { type: 'string', required: true, readOnly: true },
      editedAt: { type: 'string' },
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
          composite: ['commentId'],
          template: 'COMMENT#${commentId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);

export type CommentRecord = EntityItem<typeof CommentEntity>;
