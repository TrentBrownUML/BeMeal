import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FollowRequestList, FollowResponse } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { meQueryKey } from '@/features/profile/useProfile';
import { api } from '@/lib/api';

async function tokenOrThrow(getIdToken: () => Promise<string | null>): Promise<string> {
  const token = await getIdToken();
  if (!token) throw new Error('Your session expired. Please sign in again.');
  return token;
}

function invalidateSocial(queryClient: ReturnType<typeof useQueryClient>, handle: string) {
  void queryClient.invalidateQueries({ queryKey: ['user', handle] });
  void queryClient.invalidateQueries({ queryKey: meQueryKey });
  void queryClient.invalidateQueries({ queryKey: ['feed'] });
  void queryClient.invalidateQueries({ queryKey: ['follow-requests'] });
}

export function useFollow() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ handle, follow }: { handle: string; follow: boolean }) => {
      const token = await tokenOrThrow(getIdToken);
      const result: FollowResponse = follow
        ? await api.follow(token, handle)
        : await api.unfollow(token, handle);
      return { handle, result };
    },
    onSuccess: ({ handle }) => invalidateSocial(queryClient, handle),
  });
}

export function useFollowRequests() {
  const { getIdToken, status } = useAuth();

  return useQuery<FollowRequestList>({
    queryKey: ['follow-requests'],
    enabled: status === 'signed_in',
    queryFn: async () => api.followRequests(await tokenOrThrow(getIdToken)),
    staleTime: 30_000,
  });
}

export function useFollowDecision() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ handle, accept }: { handle: string; accept: boolean }) => {
      const token = await tokenOrThrow(getIdToken);
      return accept
        ? api.acceptFollowRequest(token, handle)
        : api.declineFollowRequest(token, handle);
    },
    onSuccess: (_data, variables) => invalidateSocial(queryClient, variables.handle),
  });
}

export function useBlock() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ handle, blocked }: { handle: string; blocked: boolean }) => {
      const token = await tokenOrThrow(getIdToken);
      return blocked ? api.block(token, handle) : api.unblock(token, handle);
    },
    onSuccess: (_data, variables) => invalidateSocial(queryClient, variables.handle),
  });
}

export function useReport() {
  const { getIdToken } = useAuth();

  return useMutation({
    mutationFn: async (input: { targetType: 'meal' | 'user'; targetId: string; reason: string }) =>
      api.report(await tokenOrThrow(getIdToken), input),
  });
}
