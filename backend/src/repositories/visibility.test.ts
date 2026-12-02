import { describe, expect, it } from 'vitest';
import type { Meal } from '@bemeal/shared';
import { canViewMeal } from './feed-repository';
import type { ProfileRecord } from './profile-repository';

const meal = (overrides: Partial<Meal> = {}): Meal => ({
  mealId: 'meal-1',
  userId: 'author',
  mealDate: '2026-12-01',
  slot: 'lunch',
  imageKey: 'meals/author/2026-12-01/meal-1.jpg',
  createdAt: '2026-12-01T12:00:00.000Z',
  analysisStatus: 'complete',
  likeCount: 0,
  audience: 'public',
  ...overrides,
});

const author = (overrides: Partial<ProfileRecord> = {}): ProfileRecord => ({
  userId: 'author',
  handle: 'author',
  displayName: 'Author',
  bio: null,
  avatarKey: null,
  visibility: 'public',
  followerCount: 0,
  followingCount: 0,
  postCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

const viewer = (overrides: Partial<Parameters<typeof canViewMeal>[2]> = {}) => ({
  userId: 'viewer',
  following: new Set<string>(),
  blockedByMe: new Set<string>(),
  blockingMe: new Set<string>(),
  ...overrides,
});

describe('canViewMeal', () => {
  it('lets the author see their own plate', () => {
    expect(
      canViewMeal(
        meal({ audience: 'friends' }),
        author({ visibility: 'private' }),
        viewer({ userId: 'author' }),
      ),
    ).toBe(true);
  });

  it('shows public plates on public accounts to everyone signed in', () => {
    expect(canViewMeal(meal(), author(), viewer())).toBe(true);
  });

  it('hides friends-only plates from non-followers', () => {
    expect(canViewMeal(meal({ audience: 'friends' }), author(), viewer())).toBe(false);
  });

  it('shows friends-only plates to accepted followers', () => {
    expect(
      canViewMeal(
        meal({ audience: 'friends' }),
        author(),
        viewer({ following: new Set(['author']) }),
      ),
    ).toBe(true);
  });

  it('hides every plate from a private account unless followed', () => {
    expect(canViewMeal(meal(), author({ visibility: 'private' }), viewer())).toBe(false);
    expect(
      canViewMeal(
        meal(),
        author({ visibility: 'private' }),
        viewer({ following: new Set(['author']) }),
      ),
    ).toBe(true);
  });

  it('hides both directions when either person blocked the other', () => {
    expect(canViewMeal(meal(), author(), viewer({ blockedByMe: new Set(['author']) }))).toBe(false);
    expect(canViewMeal(meal(), author(), viewer({ blockingMe: new Set(['author']) }))).toBe(false);
  });
});
