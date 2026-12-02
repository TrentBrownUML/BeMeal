import { DEFAULT_APP_TIMEZONE } from '@bemeal/shared';

function env(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

// Env is injected by the CDK stack. This fallback is for `vitest` and local scripts.
export const config = {
  tableName: env('TABLE_NAME', 'BeMeal'),
  imageBucket: env('IMAGE_BUCKET', ''),
  imageBaseUrl: env('IMAGE_BASE_URL', ''),
  appTimezone: env('APP_TIMEZONE', DEFAULT_APP_TIMEZONE),
  allowedOrigins: env('ALLOWED_ORIGINS', 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  maxMealsPerDay: Number(env('MAX_MEALS_PER_DAY', '3')),
  bedrockModelId: env('BEDROCK_MODEL_ID', 'amazon.nova-lite-v1:0'),
  uploadUrlTtlSeconds: 300,
} as const;
