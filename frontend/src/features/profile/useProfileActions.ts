import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UpdateProfileRequest, UserProfile } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { meQueryKey } from '@/features/profile/useProfile';
import { api } from '@/lib/api';
import { prepareMealPhoto } from '@/lib/image';
import { putToPresignedUrl } from '@/lib/upload';

async function tokenOrThrow(getIdToken: () => Promise<string | null>): Promise<string> {
  const token = await getIdToken();
  if (!token) throw new Error('Your session expired. Please sign in again.');
  return token;
}

export function useUpdateProfile() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: UpdateProfileRequest) =>
      api.updateMe(await tokenOrThrow(getIdToken), patch),
    onSuccess: (profile: UserProfile) => {
      queryClient.setQueryData(meQueryKey, profile);
      void queryClient.invalidateQueries({ queryKey: ['user', profile.handle] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

/** Resize, upload to S3, then point the profile at the new key. */
export function useAvatarUpload() {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const token = await tokenOrThrow(getIdToken);
      const prepared = await prepareMealPhoto(file);
      const ticket = await api.avatarUpload(token);
      await putToPresignedUrl(ticket.uploadUrl, prepared);
      return api.avatarComplete(token, ticket.key);
    },
    onSuccess: (profile: UserProfile) => {
      queryClient.setQueryData(meQueryKey, profile);
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}
