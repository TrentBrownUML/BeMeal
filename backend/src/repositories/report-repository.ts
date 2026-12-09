import { randomUUID } from 'node:crypto';
import type { ReportTarget } from '../entities/report';
import { ReportEntity } from '../entities';

export async function createReport(input: {
  reporterId: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  mealId?: string;
  commentText?: string;
  commentAuthorId?: string;
}): Promise<{ reportId: string }> {
  const reportId = randomUUID();
  await ReportEntity.create({
    reportId,
    ...input,
    status: 'open',
  }).go();
  return { reportId };
}
