import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';

export type FeedKind = 'friends' | 'popular';

/** Partial key: invalidating this refreshes both feed tabs. */
export const feedQueryKey = ['feed'] as const;

export function useFeed(kind: FeedKind) {
  const { getIdToken } = useAuth();

  return useQuery({
    queryKey: [...feedQueryKey, kind],
    queryFn: async () => {
      const token = await getIdToken();
      if (!token) {
        throw new ApiError(401, 'unauthenticated', 'Your session expired. Please sign in again.');
      }
      return kind === 'popular' ? api.feedPopular(token) : api.feedFriends(token);
    },
    // A locked feed is an expected state, not a transient failure.
    retry: (attempts, error) =>
      attempts < 1 && !(error instanceof ApiError && error.status === 403),
    // Keep the feed live while the image worker describes new plates.
    refetchInterval: (query) => {
      const data = query.state.data;
      const analyzing = data?.meals.some(
        (meal) => meal.analysisStatus === 'pending' || meal.analysisStatus === 'in_progress',
      );
      return analyzing ? 6000 : false;
    },
  });
}
