import type { APIGatewayProxyHandlerV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { errorResponse, withCors } from '../lib/http';

// One Lambda behind every route
export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const requestId = event.requestContext.requestId;
  const origin = event.headers?.origin;
  const reply = (response: APIGatewayProxyStructuredResultV2) => withCors(response, origin);

  return reply(errorResponse(500, 'internal_error', 'Something went wrong.', requestId));
};
