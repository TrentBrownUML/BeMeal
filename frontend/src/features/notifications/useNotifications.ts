import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationUnreadCount } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';
import { tokenOrThrow } from '@/lib/auth-token';

export const notificationsQueryKey = ['notifications', 'list'] as const;
export const notificationUnreadQueryKey = ['notifications', 'unread'] as const;

export function useNotifications(limit = 50) {
  const { getIdToken, status } = useAuth();

  return useQuery({
    queryKey: [...notificationsQueryKey, limit],
    enabled: status === 'signed_in',
    queryFn: async () => api.notifications(await tokenOrThrow(getIdToken), limit),
    staleTime: 30_000,
  });
}

/**
 * Polled rather than pushed for now: likes and follows are not urgent, and a
 * one-minute badge refresh avoids a websocket just to move a dot.
 */
export function useNotificationUnreadCount() {
  const { getIdToken, status } = useAuth();

  return useQuery({
    queryKey: notificationUnreadQueryKey,
    enabled: status === 'signed_in',
    queryFn: async () => api.notificationUnreadCount(await tokenOrThrow(getIdToken)),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationsRead() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (through?: string) =>
      api.markNotificationsRead(await tokenOrThrow(getIdToken), through),
    onSuccess: (result) => {
      queryClient.setQueryData<NotificationUnreadCount>(notificationUnreadQueryKey, {
        count: result.unreadCount,
      });
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
    },
  });
}
