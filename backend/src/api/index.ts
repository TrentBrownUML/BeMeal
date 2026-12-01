import type { APIGatewayProxyHandlerV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { errorResponse, HttpError, withCors } from '../lib/http';
import type { ApiEvent } from '../lib/types';
import { routes } from './routes';

// One Lambda behind every route
export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const requestId = event.requestContext.requestId;
  const origin = event.headers?.origin;
  const reply = (response: APIGatewayProxyStructuredResultV2) => withCors(response, origin);

  try {
    const route = routes[event.routeKey];
    if (!route) {
      return reply(
        errorResponse(404, 'not_found', `No route registered for ${event.routeKey}`, requestId),
      );
    }
    // Routes under /v1 are registered with the JWT authorizer
    return reply(await route(event as ApiEvent));
  } catch (error) {
    if (error instanceof HttpError) {
      return reply(errorResponse(error.statusCode, error.code, error.message, requestId));
    }
    console.error('unhandled_error', { requestId, routeKey: event.routeKey, error });
    return reply(errorResponse(500, 'internal_error', 'Something went wrong.', requestId));
  }
};
