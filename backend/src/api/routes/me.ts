import { getAuthContext } from '../../lib/auth';
import { json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';

// Basic test for Cognito -> API Gateway -> Lambda.
// TODO: Replace with real /me endpoint
export const me: RouteHandler = async (event) => {
  const auth = getAuthContext(event);
  return json(200, { userId: auth.userId, email: auth.email ?? null });
};
