import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import type { CommentsResponse } from '@bemeal/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';
import { tokenOrThrow } from '@/lib/auth-token';

export const commentsQueryKey = (mealId: string) => ['plate-comments', mealId] as const;

export function useComments(mealId: string) {
  const { getIdToken } = useAuth();

  return useInfiniteQuery({
    queryKey: commentsQueryKey(mealId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) =>
      api.comments(await tokenOrThrow(getIdToken), mealId, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    retry: (attempt, error) => attempt === 0 && !(error instanceof ApiError && error.status < 500),
    staleTime: 0,
  });
}

type CommentAction =
  | { kind: 'post'; text: string }
  | { kind: 'edit'; commentId: string; text: string }
  | { kind: 'delete'; commentId: string }
  | { kind: 'report'; commentId: string; reason: string };

export function useCommentAction(mealId: string) {
  const { getIdToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (action: CommentAction) => {
      const token = await tokenOrThrow(getIdToken);
      switch (action.kind) {
        case 'post':
          await api.createComment(token, mealId, { text: action.text });
          break;
        case 'edit':
          await api.editComment(token, mealId, action.commentId, { text: action.text });
          break;
        case 'delete':
          await api.deleteComment(token, mealId, action.commentId);
          break;
        case 'report':
          await api.reportComment(token, mealId, action.commentId, action.reason);
          break;
      }
    },
    onSuccess: (_, action) => {
      const queryKey = commentsQueryKey(mealId);
      if (action.kind === 'delete') {
        queryClient.setQueryData<InfiniteData<CommentsResponse>>(
          queryKey,
          (data) =>
            data && {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                comments: page.comments.filter(({ commentId }) => commentId !== action.commentId),
              })),
            },
        );
      }
      if (action.kind !== 'report') {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
