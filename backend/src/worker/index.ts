import type { S3Event, S3EventRecord, SQSBatchItemFailure, SQSHandler } from 'aws-lambda';
import { mealIdFromImageKey } from '../lib/images';
import { claimMealForAnalysis, saveMealAnalysis } from '../repositories';
import { analyzeImage } from './analysis';

// S3 -> SQS -> this. claimMealForAnalysis is a conditional write so the first to win anayzes
export const handler: SQSHandler = async (event) => {
  const failures: SQSBatchItemFailure[] = [];

  for (const record of event.Records) {
    try {
      const s3Event = JSON.parse(record.body) as S3Event;
      for (const s3Record of s3Event.Records ?? []) {
        await processImage(s3Record);
      }
    } catch (error) {
      console.error('analysis_record_failed', { messageId: record.messageId, error });
      failures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures: failures };
};

async function processImage(record: S3EventRecord): Promise<void> {
  // S3 keys arrive URL-encoded; '+' means a literal space.
  const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
  const mealId = mealIdFromImageKey(key);
  if (!mealId) {
    console.warn('skipping_unexpected_key', { key });
    return;
  }

  const claimed = await claimMealForAnalysis(mealId);
  if (!claimed) {
    console.info('meal_already_analyzed_or_missing', { mealId });
    return;
  }

  const analysis = await analyzeImage({ bucket: record.s3.bucket.name, key });
  await saveMealAnalysis(mealId, analysis);
  console.info('meal_analyzed', { mealId, model: analysis.model });
}
