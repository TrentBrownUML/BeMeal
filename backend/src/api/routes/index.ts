import type { RouteHandler } from '../../lib/types';
import { completeMealRoute } from './complete-meal';
import { createMealRoute } from './create-meal';
import { getFeed } from './get-feed';
import { health } from './health';
import { likeMealRoute, unlikeMealRoute } from './like-meal';
import { me } from './me';

// Paths mirror infra/lib/bemeal-stack.ts
export const routes: Record<string, RouteHandler> = {
  'GET /health': health,
  'GET /v1/me': me,
  'GET /v1/feed': getFeed,
  'POST /v1/meals': createMealRoute,
  'POST /v1/meals/{mealId}/complete': completeMealRoute,
  'POST /v1/meals/{mealId}/like': likeMealRoute,
  'DELETE /v1/meals/{mealId}/like': unlikeMealRoute,
};
