import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { HttpError } from './http';

export interface AuthContext {
  // Cognito `sub`, acts as user id
  userId: string;
  email?: string;
}

// API Gateway already verified the JWT, just read the claims
export function getAuthContext(event: APIGatewayProxyEventV2WithJWTAuthorizer): AuthContext {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const sub = claims.sub;
  if (typeof sub !== 'string' || sub.length === 0) {
    throw new HttpError(401, 'unauthenticated', 'Missing subject claim on the request.');
  }
  return {
    userId: sub,
    email: typeof claims.email === 'string' ? claims.email : undefined,
  };
}
