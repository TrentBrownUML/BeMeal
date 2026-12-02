import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 * Handle claim. A conditional create on this item is what makes handles unique
 * across accounts; the profile points at the claim, not the other way around.
 *
 *   pk=HANDLE#<handle>  sk=META
 */
export const HandleEntity = new Entity(
  {
    model: { entity: 'handle', version: '1', service: 'bemeal' },
    attributes: {
      handle: { type: 'string', required: true },
      userId: { type: 'string', required: true },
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
          composite: ['handle'],
          template: 'HANDLE#${handle}',
        },
        sk: { field: 'sk', casing: 'none', composite: [], template: 'META' },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
