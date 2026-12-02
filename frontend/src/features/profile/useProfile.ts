import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';
import { tokenOrThrow } from '@/lib/auth-token';

export const meQueryKey = ['me'] as const;

export function useMe() {
  const { getIdToken, status } = useAuth();

  return useQuery({
    queryKey: meQueryKey,
    enabled: status === 'signed_in',
    queryFn: async () => api.me(await tokenOrThrow(getIdToken)),
    staleTime: 60_000,
  });
}

export function useUserProfile(handle: string | undefined) {
  const { getIdToken } = useAuth();

  return useQuery({
    queryKey: ['user', handle],
    enabled: Boolean(handle),
    queryFn: async () => api.user(await tokenOrThrow(getIdToken), handle!),
    staleTime: 30_000,
  });
}

export function useUserMeals(handle: string | undefined) {
  const { getIdToken } = useAuth();

  return useQuery({
    queryKey: ['user', handle, 'meals'],
    enabled: Boolean(handle),
    queryFn: async () => api.userMeals(await tokenOrThrow(getIdToken), handle!),
    staleTime: 30_000,
  });
}
