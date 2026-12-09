import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateMealRequest } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { feedQueryKey } from '@/features/feed/useFeed';
import { meQueryKey } from '@/features/profile/useProfile';
import { api } from '@/lib/api';
import { tokenOrThrow } from '@/lib/auth-token';
import { commentsQueryKey } from './useComments';

export const mealQueryKey = (mealId: string) => ['meal', mealId] as const;

export function useMeal(mealId: string | undefined) {
  const { getIdToken, status } = useAuth();

  return useQuery({
    queryKey: ['meal', mealId],
    enabled: Boolean(mealId) && status === 'signed_in',
    queryFn: async () => api.meal(await tokenOrThrow(getIdToken), mealId!),
    staleTime: 30_000,
    refetchInterval: (query) => {
      const analysisStatus = query.state.data?.meal.analysisStatus;
      return analysisStatus === 'pending' || analysisStatus === 'in_progress' ? 6000 : false;
    },
  });
}

export function useUpdateMeal(mealId: string) {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: UpdateMealRequest) =>
      api.updateMeal(await tokenOrThrow(getIdToken), mealId, patch),
    onSuccess: (response) => {
      queryClient.setQueryData(mealQueryKey(mealId), response);
      void queryClient.invalidateQueries({ queryKey: feedQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['user'] });
    },
  });
}

export function useDeleteMeal(mealId: string) {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => api.deleteMeal(await tokenOrThrow(getIdToken), mealId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: mealQueryKey(mealId) });
      queryClient.removeQueries({ queryKey: commentsQueryKey(mealId) });
      void queryClient.invalidateQueries({ queryKey: feedQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      void queryClient.invalidateQueries({ queryKey: meQueryKey });
    },
  });
}
