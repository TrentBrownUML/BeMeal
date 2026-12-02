import { z } from 'zod';
import { MEAL_AUDIENCES } from './constants';
import { feedMealSchema, isoDateSchema, mealSlotSchema } from './meal';
import { userProfileSchema } from './profile';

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

export const meResponseSchema = userProfileSchema;
export type MeResponse = z.infer<typeof meResponseSchema>;

export const createMealRequestSchema = z.object({
  slot: mealSlotSchema,
  caption: z.string().max(280).optional(),
  audience: z.enum(MEAL_AUDIENCES).optional(),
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

export const updateMealRequestSchema = z.object({
  caption: z.string().max(280).optional(),
  audience: z.enum(MEAL_AUDIENCES).optional(),
});
export type UpdateMealRequest = z.infer<typeof updateMealRequestSchema>;

export const mealResponseSchema = z.object({
  meal: feedMealSchema,
});
export type MealResponse = z.infer<typeof mealResponseSchema>;

export const userMealsResponseSchema = z.object({
  // True when the profile is private and the viewer is not an accepted follower.
  locked: z.boolean(),
  meals: z.array(feedMealSchema),
  nextCursor: z.string().nullable(),
});
export type UserMealsResponse = z.infer<typeof userMealsResponseSchema>;

export const avatarUploadRequestSchema = z.object({
  contentType: z.string().trim().min(1).max(100).optional(),
});
export type AvatarUploadRequest = z.infer<typeof avatarUploadRequestSchema>;

export const avatarUploadResponseSchema = z.object({
  key: z.string(),
  uploadUrl: z.string(),
  expiresIn: z.number().int().positive(),
});
export type AvatarUploadResponse = z.infer<typeof avatarUploadResponseSchema>;

export const avatarCompleteRequestSchema = z.object({
  key: z.string().regex(/^avatars\//, 'Expected an avatar key.'),
});
export type AvatarCompleteRequest = z.infer<typeof avatarCompleteRequestSchema>;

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
