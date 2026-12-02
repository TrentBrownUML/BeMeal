import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateMealRequest } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { feedQueryKey } from '@/features/feed/useFeed';
import { meQueryKey } from '@/features/profile/useProfile';
import { api, ApiError } from '@/lib/api';

export const mealQueryKey = (mealId: string) => ['meal', mealId] as const;

async function tokenOrThrow(getIdToken: () => Promise<string | null>): Promise<string> {
  const token = await getIdToken();
  if (!token) {
    throw new ApiError(401, 'unauthenticated', 'Your session expired. Please sign in again.');
  }
  return token;
}

export function useMeal(mealId: string | undefined) {
  const { getIdToken, status } = useAuth();

  return useQuery({
    queryKey: ['meal', mealId],
    enabled: Boolean(mealId) && status === 'signed_in',
    queryFn: async () => api.meal(await tokenOrThrow(getIdToken), mealId!),
    staleTime: 30_000,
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
      void queryClient.invalidateQueries({ queryKey: feedQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      void queryClient.invalidateQueries({ queryKey: meQueryKey });
    },
  });
}
