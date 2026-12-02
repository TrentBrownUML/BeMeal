import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

export const BLOCK_KINDS = ['BLOCK', 'BLOCKED_BY'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

/**
 * A block is two items: the blocker's edge and the reverse marker. Feed requests
 * read their own partition for both, so a single query covers both directions.
 *
 *   pk=USER#<ownerId>  sk=BLOCK#<targetId>       owner blocked target
 *   pk=USER#<ownerId>  sk=BLOCKED_BY#<targetId>  target blocked owner
 */
export const BlockEntity = new Entity(
  {
    model: { entity: 'block', version: '1', service: 'bemeal' },
    attributes: {
      ownerId: { type: 'string', required: true },
      targetId: { type: 'string', required: true },
      kind: { type: BLOCK_KINDS, required: true },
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
          composite: ['ownerId'],
          template: 'USER#${ownerId}',
        },
        sk: {
          field: 'sk',
          casing: 'none',
          composite: ['kind', 'targetId'],
          template: '${kind}#${targetId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
