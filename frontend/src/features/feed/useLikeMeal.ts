import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FeedResponse, MealResponse } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';
import { feedQueryKey } from './useFeed';

interface LikeVariables {
  mealId: string;
  liked: boolean;
}

const applyLike = (data: FeedResponse | undefined, { mealId, liked }: LikeVariables) =>
  data
    ? {
        ...data,
        meals: data.meals.map((meal) =>
          meal.mealId === mealId
            ? {
                ...meal,
                likedByMe: liked,
                likeCount: Math.max(0, meal.likeCount + (liked ? 1 : -1)),
              }
            : meal,
        ),
      }
    : data;

const applyLikeToMeal = (data: MealResponse | undefined, { mealId, liked }: LikeVariables) =>
  data?.meal.mealId === mealId
    ? {
        ...data,
        meal: {
          ...data.meal,
          likedByMe: liked,
          likeCount: Math.max(0, data.meal.likeCount + (liked ? 1 : -1)),
        },
      }
    : data;

/**
 * Toggle a positive-only signal. Feed tabs and an open plate detail are patched
 * before the request so the heart responds immediately; a failure restores
 * every cached copy.
 */
export function useLikeMeal() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ mealId, liked }: LikeVariables) => {
      const token = await getIdToken();
      if (!token) {
        throw new ApiError(401, 'unauthenticated', 'Your session expired. Please sign in again.');
      }
      return liked ? api.likeMeal(token, mealId) : api.unlikeMeal(token, mealId);
    },
    onMutate: async (variables) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: feedQueryKey }),
        queryClient.cancelQueries({ queryKey: ['meal'] }),
      ]);
      const previousFeeds = queryClient.getQueriesData<FeedResponse>({ queryKey: feedQueryKey });
      const previousMeals = queryClient.getQueriesData<MealResponse>({ queryKey: ['meal'] });

      queryClient.setQueriesData<FeedResponse>({ queryKey: feedQueryKey }, (data) =>
        applyLike(data, variables),
      );
      queryClient.setQueriesData<MealResponse>({ queryKey: ['meal'] }, (data) =>
        applyLikeToMeal(data, variables),
      );

      return { previousFeeds, previousMeals };
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.previousFeeds ?? []) {
        queryClient.setQueryData(key, data);
      }
      for (const [key, data] of context?.previousMeals ?? []) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: feedQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['meal'] });
    },
  });
}
