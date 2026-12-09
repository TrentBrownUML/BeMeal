import { Entity } from 'electrodb';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';

export const REPORT_TARGETS = ['meal', 'user', 'comment'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

/**
 * A report for later review. There is no admin UI yet; the record is the audit
 * trail. `status` starts open so a script can query it.
 *
 *   pk=REPORT#<reportId>  sk=META
 */
export const ReportEntity = new Entity(
  {
    model: { entity: 'report', version: '1', service: 'bemeal' },
    attributes: {
      reportId: { type: 'string', required: true },
      reporterId: { type: 'string', required: true },
      targetType: { type: REPORT_TARGETS, required: true },
      targetId: { type: 'string', required: true },
      mealId: { type: 'string' },
      commentText: { type: 'string' },
      commentAuthorId: { type: 'string' },
      reason: { type: 'string', required: true },
      status: { type: 'string', required: true, default: 'open' },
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
          composite: ['reportId'],
          template: 'REPORT#${reportId}',
        },
        sk: { field: 'sk', casing: 'none', composite: [], template: 'META' },
      },
    },
  },
  { table: config.tableName, client: ddb },
);
