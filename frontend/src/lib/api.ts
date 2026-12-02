import type {
  CreateMealRequest,
  CreateMealResponse,
  FeedResponse,
  LikeResponse,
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

export const api = {
  health: () => request<{ ok: boolean; version: string; time: string }>('/health'),
  me: (token: string) => request<{ userId: string; email: string | null }>('/v1/me', { token }),
  feed: (token: string) => request<FeedResponse>('/v1/feed', { token }),
  createMeal: (token: string, body: CreateMealRequest) =>
    request<CreateMealResponse>('/v1/meals', {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),
  completeMeal: (token: string, mealId: string, body: { caption?: string }) =>
    request<void>(`/v1/meals/${mealId}/complete`, {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),
  likeMeal: (token: string, mealId: string) =>
    request<LikeResponse>(`/v1/meals/${mealId}/like`, { method: 'POST', token }),
  unlikeMeal: (token: string, mealId: string) =>
    request<LikeResponse>(`/v1/meals/${mealId}/like`, { method: 'DELETE', token }),
};
