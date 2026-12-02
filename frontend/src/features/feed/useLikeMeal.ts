import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FeedResponse } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';
import { feedQueryKey } from './useFeed';

interface LikeVariables {
  mealId: string;
  liked: boolean;
}

/**
 * Toggle a positive-only signal. The cache is updated before the request so the
 * heart responds immediately; a failure restores the previous feed.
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
    onMutate: async ({ mealId, liked }) => {
      await queryClient.cancelQueries({ queryKey: feedQueryKey });
      const previous = queryClient.getQueryData<FeedResponse>(feedQueryKey);

      queryClient.setQueryData<FeedResponse>(feedQueryKey, (data) =>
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
          : data,
      );

      return { previous };
    },
    onSuccess: (result) => {
      // Trust the server's count and state. Refetching here would briefly drop
      // the like while the feed request is in flight.
      queryClient.setQueryData<FeedResponse>(feedQueryKey, (data) =>
        data
          ? {
              ...data,
              meals: data.meals.map((meal) =>
                meal.mealId === result.mealId
                  ? { ...meal, likedByMe: result.liked, likeCount: result.likeCount }
                  : meal,
              ),
            }
          : data,
      );
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(feedQueryKey, context.previous);
    },
  });
}
