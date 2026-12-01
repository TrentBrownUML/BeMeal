function trimTrailingSlash(value: string | undefined): string {
  return (value ?? '').replace(/\/+$/, '');
}

/**
 * Vite inlines VITE_* at build time. `npm run env:frontend` writes these from
 * the deployed CDK outputs; CI writes the same values before `vite build`.
 */
export const env = {
  apiUrl: trimTrailingSlash(import.meta.env.VITE_API_URL),
  userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '',
  clientId: import.meta.env.VITE_COGNITO_CLIENT_ID ?? '',
  imageBaseUrl: trimTrailingSlash(import.meta.env.VITE_IMAGE_BASE_URL),
  appTimezone: import.meta.env.VITE_APP_TIMEZONE ?? 'America/New_York',
};

export const isConfigured = Boolean(env.apiUrl && env.userPoolId && env.clientId);

export function imageUrl(key: string): string {
  return `${env.imageBaseUrl}/${key}`;
}
