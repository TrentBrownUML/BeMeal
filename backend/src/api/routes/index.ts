import type { RouteHandler } from '../../lib/types';
import { avatarCompleteRoute, avatarUploadRoute } from './avatar';
import { blockRoute, blockedListRoute, unblockRoute } from './block';
import {
  createCommentRoute,
  deleteCommentRoute,
  editCommentRoute,
  listCommentsRoute,
  reportCommentRoute,
} from './comments';
import { completeMealRoute } from './complete-meal';
import { createMealRoute } from './create-meal';
import { friendsFeedRoute, popularFeedRoute } from './feed';
import { getMealRoute } from './get-meal';
import {
  acceptFollowRequestRoute,
  declineFollowRequestRoute,
  followRequestsRoute,
  followRoute,
  followersRoute,
  followingRoute,
  unfollowRoute,
} from './follow';
import { health } from './health';
import { likeMealRoute, unlikeMealRoute } from './like-meal';
import { me } from './me';
import {
  markNotificationsReadRoute,
  notificationsRoute,
  unreadNotificationCountRoute,
} from './notifications';
import { reportRoute } from './report';
import { updateMealRoute, deleteMealRoute } from './update-meal';
import { updateMeRoute } from './update-me';
import { userRoute } from './user';
import { userMealsRoute } from './user-meals';

// Paths mirror infra/lib/bemeal-stack.ts
export const routes: Record<string, RouteHandler> = {
  'GET /health': health,
  'GET /v1/me': me,
  'PATCH /v1/me': updateMeRoute,
  'POST /v1/me/avatar': avatarUploadRoute,
  'POST /v1/me/avatar/complete': avatarCompleteRoute,
  'GET /v1/me/follow-requests': followRequestsRoute,
  'POST /v1/me/follow-requests/{handle}/accept': acceptFollowRequestRoute,
  'POST /v1/me/follow-requests/{handle}/decline': declineFollowRequestRoute,
  'GET /v1/me/blocks': blockedListRoute,
  'GET /v1/notifications': notificationsRoute,
  'GET /v1/notifications/unread-count': unreadNotificationCountRoute,
  'POST /v1/notifications/read': markNotificationsReadRoute,
  'GET /v1/feed/friends': friendsFeedRoute,
  'GET /v1/feed/popular': popularFeedRoute,
  'GET /v1/users/{handle}': userRoute,
  'GET /v1/users/{handle}/meals': userMealsRoute,
  'GET /v1/users/{handle}/followers': followersRoute,
  'GET /v1/users/{handle}/following': followingRoute,
  'POST /v1/users/{handle}/follow': followRoute,
  'DELETE /v1/users/{handle}/follow': unfollowRoute,
  'POST /v1/users/{handle}/block': blockRoute,
  'DELETE /v1/users/{handle}/block': unblockRoute,
  'POST /v1/reports': reportRoute,
  'POST /v1/meals': createMealRoute,
  'GET /v1/meals/{mealId}': getMealRoute,
  'PATCH /v1/meals/{mealId}': updateMealRoute,
  'DELETE /v1/meals/{mealId}': deleteMealRoute,
  'POST /v1/meals/{mealId}/complete': completeMealRoute,
  'POST /v1/meals/{mealId}/like': likeMealRoute,
  'DELETE /v1/meals/{mealId}/like': unlikeMealRoute,
  'GET /v1/meals/{mealId}/comments': listCommentsRoute,
  'POST /v1/meals/{mealId}/comments': createCommentRoute,
  'PATCH /v1/meals/{mealId}/comments/{commentId}': editCommentRoute,
  'DELETE /v1/meals/{mealId}/comments/{commentId}': deleteCommentRoute,
  'POST /v1/meals/{mealId}/comments/{commentId}/report': reportCommentRoute,
};
