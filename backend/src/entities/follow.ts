import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

export const FOLLOW_KINDS = ['FOLLOWING', 'FOLLOWER', 'REQUEST'] as const;
export type FollowKind = (typeof FOLLOW_KINDS)[number];

/**
 * One directed edge in the follow graph, stored on the owner's partition.
 *
 *   pk=USER#<ownerId>  sk=FOLLOWING#<targetId>  owner follows target
 *   pk=USER#<ownerId>  sk=FOLLOWER#<targetId>   target follows owner
 *   pk=USER#<ownerId>  sk=REQUEST#<targetId>    target asked to follow owner
 *
 * The duplicate direction is what makes follower lists and "do I follow them?"
 * single-partition operations.
 */
export const FollowEntity = new Entity(
  {
    model: { entity: 'follow', version: '1', service: 'bemeal' },
    attributes: {
      ownerId: { type: 'string', required: true },
      targetId: { type: 'string', required: true },
      kind: { type: FOLLOW_KINDS, required: true },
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
