import { z } from 'zod';
import { feedMealSchema, isoDateSchema, mealSlotSchema } from './meal';

// Every non-2xx response uses this envelope
export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

export const healthResponseSchema = z.object({
  ok: z.boolean(),
  version: z.string(),
  time: z.string(),
});

export const meResponseSchema = z.object({
  userId: z.string(),
  email: z.string().nullable(),
});

export const createMealRequestSchema = z.object({
  slot: mealSlotSchema,
  caption: z.string().max(280).optional(),
});
export type CreateMealRequest = z.infer<typeof createMealRequestSchema>;

export const createMealResponseSchema = z.object({
  mealId: z.string(),
  imageKey: z.string(),
  uploadUrl: z.string(),
  expiresIn: z.number().int().positive(),
});
export type CreateMealResponse = z.infer<typeof createMealResponseSchema>;

export const completeMealRequestSchema = z.object({
  caption: z.string().max(280).optional(),
});

export const feedResponseSchema = z.object({
  mealDate: isoDateSchema,
  // False until the caller has posted at least one meal for mealDate.
  unlocked: z.boolean(),
  meals: z.array(feedMealSchema),
});
export type FeedResponse = z.infer<typeof feedResponseSchema>;

/**
 * Response to liking or unliking. Both operations are idempotent, so `liked`
 * describes the state after the call rather than what changed.
 */
export const likeResponseSchema = z.object({
  mealId: z.string(),
  liked: z.boolean(),
  likeCount: z.number().int().nonnegative(),
});
export type LikeResponse = z.infer<typeof likeResponseSchema>;
