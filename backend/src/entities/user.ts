import { PROFILE_VISIBILITIES } from '@bemeal/shared';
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
      // Identity shown to other people. Optional for records written before profiles.
      handle: { type: 'string', required: false },
      displayName: { type: 'string', required: false },
      bio: { type: 'string', required: false },
      avatarKey: { type: 'string', required: false },
      visibility: { type: PROFILE_VISIBILITIES, required: false, default: 'public' },
      followerCount: { type: 'number', required: false, default: 0 },
      followingCount: { type: 'number', required: false, default: 0 },
      postCount: { type: 'number', required: false, default: 0 },
      // Watermark for the inbox: everything at or before this instant is read.
      notificationsReadAt: { type: 'string', required: false },
      createdAt: {
        type: 'string',
        required: true,
        readOnly: true,
        default: () => new Date().toISOString(),
      },
      updatedAt: {
        type: 'string',
        required: false,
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
