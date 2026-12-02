import type { RouteHandler } from '../../lib/types';
import { getFeed } from './get-feed';
import { health } from './health';
import { me } from './me';

// Paths mirror infra/lib/bemeal-stack.ts
export const routes: Record<string, RouteHandler> = {
  'GET /health': health,
  'GET /v1/me': me,
  'GET /v1/feed': getFeed,
};
