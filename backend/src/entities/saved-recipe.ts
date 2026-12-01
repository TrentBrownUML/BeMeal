import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 *  Saved recipe
 *
 *  pk=USER#<sub>  sk=SAVED#<recipeId>
 */
export const SavedRecipeEntity = new Entity(
  {
    model: { entity: 'saved', version: '1', service: 'bemeal' },
    attributes: {
      userId: { type: 'string', required: true },
      recipeId: { type: 'string', required: true },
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
          composite: ['recipeId'],
          template: 'SAVED#${recipeId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
