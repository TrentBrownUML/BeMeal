import { reportRequestSchema } from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { json, parseJsonBody } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';
import { createReport } from '../../repositories';

export const reportRoute: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  const body = parseJsonBody(event.body, reportRequestSchema);
  const report = await createReport({
    reporterId: auth.userId,
    targetType: body.targetType,
    targetId: body.targetId,
    reason: body.reason,
  });
  return json(202, report);
};
