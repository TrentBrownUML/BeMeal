import { ApiError } from './api';

/** One place to turn "no token" into the same expired-session error. */
export async function tokenOrThrow(getIdToken: () => Promise<string | null>): Promise<string> {
  const token = await getIdToken();
  if (!token) {
    throw new ApiError(401, 'unauthenticated', 'Your session expired. Please sign in again.');
  }
  return token;
}
