import { ANALYSIS_STATUSES, MEAL_AUDIENCES, MEAL_SLOTS } from '@bemeal/shared';
import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

/**
 *  Meal record.
 *
 *  pk=MEAL#<mealId>                 sk=META
 *  gsi1pk=FEED#<date>#<slot>        gsi1sk=MEAL#<createdAt>#<mealId>
 *  gsi2pk=USER#<sub>#<date>         gsi2sk=SLOT#<slot>
 */
export const MealEntity = new Entity(
  {
    model: { entity: 'meal', version: '1', service: 'bemeal' },
    attributes: {
      mealId: { type: 'string', required: true },
      userId: { type: 'string', required: true },
      mealDate: {
        type: 'string',
        required: true,
        validate: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
      },
      slot: { type: MEAL_SLOTS, required: true },
      imageKey: { type: 'string', required: true },
      caption: {
        type: 'string',
        required: false,
        validate: (value) => value == null || value.length <= 280,
      },
      createdAt: {
        type: 'string',
        required: true,
        readOnly: true,
        default: () => new Date().toISOString(),
      },
      analysisStatus: {
        type: ANALYSIS_STATUSES,
        required: true,
        default: 'pending',
      },
      // Written by the image worker once Bedrock has described the photo.
      analysis: { type: 'any', required: false },
      analyzedAt: { type: 'string', required: false },
      // Denormalized positive-only counter, kept in step with Like items by a
      // transaction. Optional so meals written before likes existed still read.
      likeCount: { type: 'number', required: false, default: 0 },
      // Who may see the plate. Older items default to public.
      audience: { type: MEAL_AUDIENCES, required: false, default: 'public' },
      deleting: { type: 'boolean', required: false },
    },
    indexes: {
      primary: {
        pk: {
          field: 'pk',
          casing: 'none',
          composite: ['mealId'],
          template: 'MEAL#${mealId}',
        },
        sk: { field: 'sk', casing: 'none', composite: [], template: 'META' },
      },
      feed: {
        index: 'gsi1',
        projection: 'all',
        pk: {
          field: 'gsi1pk',
          casing: 'none',
          composite: ['mealDate', 'slot'],
          template: 'FEED#${mealDate}#${slot}',
        },
        sk: {
          field: 'gsi1sk',
          casing: 'none',
          composite: ['createdAt', 'mealId'],
          template: 'MEAL#${createdAt}#${mealId}',
        },
      },
      userDay: {
        index: 'gsi2',
        projection: 'all',
        pk: {
          field: 'gsi2pk',
          casing: 'none',
          composite: ['userId', 'mealDate'],
          template: 'USER#${userId}#${mealDate}',
        },
        sk: {
          field: 'gsi2sk',
          casing: 'none',
          composite: ['slot'],
          template: 'SLOT#${slot}',
        },
      },
      // A user's plates across days, newest first. Built from attributes that
      // already exist, so DynamoDB backfills it for older meals automatically.
      userTimeline: {
        index: 'gsi6',
        projection: 'all',
        pk: {
          field: 'gsi6pk',
          casing: 'none',
          composite: ['userId'],
          template: 'USER#${userId}',
        },
        sk: {
          field: 'gsi6sk',
          casing: 'none',
          composite: ['createdAt', 'mealId'],
          template: '${createdAt}#${mealId}',
        },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
