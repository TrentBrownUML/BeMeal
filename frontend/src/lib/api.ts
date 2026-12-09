import type {
  AvatarUploadResponse,
  BlockResponse,
  CommentsResponse,
  CreateMealRequest,
  CreateMealResponse,
  FeedResponse,
  FollowList,
  FollowRequestList,
  FollowResponse,
  LikeResponse,
  MarkNotificationsReadResponse,
  MealResponse,
  NotificationList,
  NotificationUnreadCount,
  ProfileSummary,
  ReportRequest,
  UpdateMealRequest,
  UpdateProfileRequest,
  UserProfile,
  UserMealsResponse,
  WriteCommentRequest,
} from '@bemeal/shared';
import { env } from './env';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions extends Omit<RequestInit, 'headers'> {
  token?: string;
  headers?: Record<string, string>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, headers, ...rest } = options;
  const response = await fetch(`${env.apiUrl}${path}`, {
    ...rest,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  const text = await response.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }

  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | undefined)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'unknown',
      error?.message ?? response.statusText ?? 'Request failed.',
    );
  }

  return body as T;
}

const handlePath = (handle: string) => encodeURIComponent(handle);
const commentsPath = (mealId: string) => `/v1/meals/${encodeURIComponent(mealId)}/comments`;
const commentPath = (mealId: string, commentId: string) =>
  `${commentsPath(mealId)}/${encodeURIComponent(commentId)}`;

export const api = {
  health: () => request<{ ok: boolean; version: string; time: string }>('/health'),
  me: (token: string) => request<UserProfile>('/v1/me', { token }),
  updateMe: (token: string, body: UpdateProfileRequest) =>
    request<UserProfile>('/v1/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
      token,
    }),
  avatarUpload: (token: string) =>
    request<AvatarUploadResponse>('/v1/me/avatar', { method: 'POST', token }),
  avatarComplete: (token: string, key: string) =>
    request<UserProfile>('/v1/me/avatar/complete', {
      method: 'POST',
      body: JSON.stringify({ key }),
      token,
    }),

  notifications: (token: string, limit = 50) =>
    request<NotificationList>(`/v1/notifications?limit=${limit}`, { token }),
  notificationUnreadCount: (token: string) =>
    request<NotificationUnreadCount>('/v1/notifications/unread-count', { token }),
  markNotificationsRead: (token: string, through?: string) =>
    request<MarkNotificationsReadResponse>('/v1/notifications/read', {
      method: 'POST',
      body: JSON.stringify(through ? { through } : {}),
      token,
    }),

  feedFriends: (token: string) => request<FeedResponse>('/v1/feed/friends', { token }),
  feedPopular: (token: string) => request<FeedResponse>('/v1/feed/popular', { token }),

  user: (token: string, handle: string) =>
    request<UserProfile>(`/v1/users/${handlePath(handle)}`, { token }),
  userMeals: (token: string, handle: string) =>
    request<UserMealsResponse>(`/v1/users/${handlePath(handle)}/meals`, { token }),

  follow: (token: string, handle: string) =>
    request<FollowResponse>(`/v1/users/${handlePath(handle)}/follow`, {
      method: 'POST',
      token,
    }),
  unfollow: (token: string, handle: string) =>
    request<FollowResponse>(`/v1/users/${handlePath(handle)}/follow`, {
      method: 'DELETE',
      token,
    }),
  followRequests: (token: string) =>
    request<FollowRequestList>('/v1/me/follow-requests', { token }),
  acceptFollowRequest: (token: string, handle: string) =>
    request<{ accepted: boolean }>(`/v1/me/follow-requests/${handlePath(handle)}/accept`, {
      method: 'POST',
      token,
    }),
  declineFollowRequest: (token: string, handle: string) =>
    request<{ declined: boolean }>(`/v1/me/follow-requests/${handlePath(handle)}/decline`, {
      method: 'POST',
      token,
    }),
  followers: (token: string, handle: string) =>
    request<FollowList>(`/v1/users/${handlePath(handle)}/followers`, { token }),
  following: (token: string, handle: string) =>
    request<FollowList>(`/v1/users/${handlePath(handle)}/following`, { token }),

  block: (token: string, handle: string) =>
    request<BlockResponse>(`/v1/users/${handlePath(handle)}/block`, {
      method: 'POST',
      token,
    }),
  unblock: (token: string, handle: string) =>
    request<BlockResponse>(`/v1/users/${handlePath(handle)}/block`, {
      method: 'DELETE',
      token,
    }),
  blocked: (token: string) => request<{ users: ProfileSummary[] }>('/v1/me/blocks', { token }),
  report: (token: string, body: ReportRequest) =>
    request<{ reportId: string }>('/v1/reports', {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),

  meal: (token: string, mealId: string) =>
    request<MealResponse>(`/v1/meals/${encodeURIComponent(mealId)}`, { token }),
  createMeal: (token: string, body: CreateMealRequest) =>
    request<CreateMealResponse>('/v1/meals', {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),
  updateMeal: (token: string, mealId: string, body: UpdateMealRequest) =>
    request<MealResponse>(`/v1/meals/${encodeURIComponent(mealId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
      token,
    }),
  deleteMeal: (token: string, mealId: string) =>
    request<{ deleted: boolean }>(`/v1/meals/${encodeURIComponent(mealId)}`, {
      method: 'DELETE',
      token,
    }),
  completeMeal: (token: string, mealId: string, body: { caption?: string }) =>
    request<void>(`/v1/meals/${encodeURIComponent(mealId)}/complete`, {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),
  likeMeal: (token: string, mealId: string) =>
    request<LikeResponse>(`/v1/meals/${encodeURIComponent(mealId)}/like`, {
      method: 'POST',
      token,
    }),
  unlikeMeal: (token: string, mealId: string) =>
    request<LikeResponse>(`/v1/meals/${encodeURIComponent(mealId)}/like`, {
      method: 'DELETE',
      token,
    }),
  comments: (token: string, mealId: string, cursor: string | null, signal: AbortSignal) =>
    request<CommentsResponse>(
      `${commentsPath(mealId)}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      { token, signal },
    ),
  createComment: (token: string, mealId: string, body: WriteCommentRequest) =>
    request<{ commentId: string }>(commentsPath(mealId), {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),
  editComment: (token: string, mealId: string, commentId: string, body: WriteCommentRequest) =>
    request<void>(commentPath(mealId, commentId), {
      method: 'PATCH',
      body: JSON.stringify(body),
      token,
    }),
  deleteComment: (token: string, mealId: string, commentId: string) =>
    request<void>(commentPath(mealId, commentId), { method: 'DELETE', token }),
  reportComment: (token: string, mealId: string, commentId: string, reason: string) =>
    request<{ reportId: string }>(`${commentPath(mealId, commentId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
      token,
    }),
};
