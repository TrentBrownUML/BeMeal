import { DEFAULT_APP_TIMEZONE } from '@bemeal/shared';

function env(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

// Env is injected by the CDK stack. This fallback is for `vitest` and local scripts.
export const config = {
  tableName: env('TABLE_NAME', 'BeMeal'),
  appTimezone: env('APP_TIMEZONE', DEFAULT_APP_TIMEZONE),
  allowedOrigins: env('ALLOWED_ORIGINS', 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;
