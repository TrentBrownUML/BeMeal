import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { ZodType } from 'zod';
import { config } from './config';

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function json(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function errorResponse(
  statusCode: number,
  code: string,
  message: string,
  requestId?: string,
): APIGatewayProxyStructuredResultV2 {
  return json(statusCode, { error: { code, message, ...(requestId ? { requestId } : {}) } });
}

/**
 * HTTP API's own CORS config only answers preflights. Real responses still need
 * an Access-Control-Allow-Origin header, and it must echo an allowed origin so
 * that localhost dev and the deployed CloudFront site both work.
 */
export function withCors(
  response: APIGatewayProxyStructuredResultV2,
  requestOrigin?: string,
): APIGatewayProxyStructuredResultV2 {
  const headers: Record<string, string | number | boolean> = { ...(response.headers ?? {}) };
  headers['access-control-allow-headers'] = 'authorization,content-type';
  headers['access-control-allow-methods'] = 'GET,POST,PUT,DELETE,OPTIONS';
  if (requestOrigin && config.allowedOrigins.includes(requestOrigin)) {
    headers['access-control-allow-origin'] = requestOrigin;
    headers.vary = 'origin';
  }
  return { ...response, headers };
}

/** Placeholder used by every route the team has not built yet. */
export function notImplemented(feature: string): APIGatewayProxyStructuredResultV2 {
  return errorResponse(
    501,
    'not_implemented',
    `${feature} is not implemented yet. See docs/architecture.md for the intended flow.`,
  );
}

export function parseJsonBody<T>(rawBody: string | undefined, schema: ZodType<T>): T {
  if (!rawBody) throw new HttpError(400, 'invalid_body', 'Request body is required.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new HttpError(400, 'invalid_body', 'Request body must be valid JSON.');
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new HttpError(400, 'invalid_body', result.error.issues[0]?.message ?? 'Invalid body.');
  }
  return result.data;
}
