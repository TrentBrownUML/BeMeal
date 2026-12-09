import { z } from 'zod';
import { isoDateTimeSchema } from './meal';
import { profileSummarySchema } from './profile';

export const COMMENT_MAX_LENGTH = 500;

export const commentIdSchema = z.string().regex(/^\d{13}_[0-9a-f-]{36}$/);

export const writeCommentRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Write a comment first.')
    .max(COMMENT_MAX_LENGTH, `Comments can be up to ${COMMENT_MAX_LENGTH} characters.`),
});
export type WriteCommentRequest = z.infer<typeof writeCommentRequestSchema>;

export const reportCommentRequestSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const commentSchema = z.object({
  commentId: commentIdSchema,
  author: profileSummarySchema,
  text: z.string(),
  createdAt: isoDateTimeSchema,
  editedAt: isoDateTimeSchema.nullable(),
});
export type Comment = z.infer<typeof commentSchema>;

export const commentsResponseSchema = z.object({
  comments: z.array(commentSchema),
  nextCursor: commentIdSchema.nullable(),
  canComment: z.boolean(),
});
export type CommentsResponse = z.infer<typeof commentsResponseSchema>;
