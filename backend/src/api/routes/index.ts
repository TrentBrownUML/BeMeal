import type { RouteHandler } from '../../lib/types';
import { health } from './health';

// Paths mirror infra/lib/bemeal-stack.ts
export const routes: Record<string, RouteHandler> = {
  'GET /health': health,
};
