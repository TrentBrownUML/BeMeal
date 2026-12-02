import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';

/**
 * ElectroDB wraps DynamoDB failures, so the conditional-check error may be the
 * cause rather than the thrown error itself.
 */
export function isConditionalCheckFailure(error: unknown): boolean {
  if (error instanceof ConditionalCheckFailedException) return true;
  if (error instanceof Error && error.cause !== undefined) {
    return isConditionalCheckFailure(error.cause);
  }
  return false;
}
