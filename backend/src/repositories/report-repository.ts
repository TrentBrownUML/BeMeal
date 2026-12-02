import { randomUUID } from 'node:crypto';
import type { ReportTarget } from '../entities/report';
import { ReportEntity } from '../entities';

export async function createReport(input: {
  reporterId: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
}): Promise<{ reportId: string }> {
  const reportId = randomUUID();
  await ReportEntity.create({
    reportId,
    reporterId: input.reporterId,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    status: 'open',
  }).go();
  return { reportId };
}
