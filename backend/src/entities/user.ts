import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * User profile.
 *
 *   pk=USER#<sub>  sk=PROFILE
 */
export const UserEntity = new Entity(
  {
    model: { entity: 'user', version: '1', service: 'bemeal' },
    attributes: {
      userId: { type: 'string', required: true },
      email: { type: 'string', required: false },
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
        sk: { field: 'sk', casing: 'none', composite: [], template: 'PROFILE' },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
