function trimTrailingSlash(value: string | undefined): string {
  return (value ?? '').replace(/\/+$/, '');
}

// Vite inlines VITE_* at build time. `npm run env:frontend` writes these from
// the stack's deployed outputs.
export const env = {
  apiUrl: trimTrailingSlash(import.meta.env.VITE_API_URL),
  userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '',
  clientId: import.meta.env.VITE_COGNITO_CLIENT_ID ?? '',
  appTimezone: import.meta.env.VITE_APP_TIMEZONE ?? 'America/New_York',
};

export const isConfigured = Boolean(env.apiUrl && env.userPoolId && env.clientId);
