import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FeedResponse } from '@bemeal/shared';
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

/**
 * Toggle a positive-only signal. Both feed tabs are patched before the request
 * so the heart responds immediately; a failure restores every cached feed.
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
      await queryClient.cancelQueries({ queryKey: feedQueryKey });
      const previous = queryClient.getQueriesData<FeedResponse>({ queryKey: feedQueryKey });

      queryClient.setQueriesData<FeedResponse>({ queryKey: feedQueryKey }, (data) =>
        applyLike(data, variables),
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.previous ?? []) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: feedQueryKey });
    },
  });
}
