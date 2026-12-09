import { z } from 'zod';
import { ANALYSIS_STATUSES, MEAL_AUDIENCES, MEAL_SLOTS } from './constants';
import { profileSummarySchema } from './profile';

export const mealSlotSchema = z.enum(MEAL_SLOTS);
export const analysisStatusSchema = z.enum(ANALYSIS_STATUSES);
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a YYYY-MM-DD date');
export const isoDateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T/, 'Expected an ISO timestamp');

/** Output contract for the image analysis worker. Strict JSON, no prose. */
export const mealAnalysisSchema = z.object({
  dishName: z.string(),
  cuisine: z.string().nullable(),
  mealSlotGuess: mealSlotSchema,
  caloriesEstimate: z.number().int().nonnegative().nullable(),
  tags: z.array(z.string()).max(8),
  suggestion: z.string(),
  confidence: z.number().min(0).max(1),
  model: z.string(),
});
export type MealAnalysis = z.infer<typeof mealAnalysisSchema>;

/**
 * A meal as stored in DynamoDB and returned by the API.
 * This is the one shape frontend and backend both compile against.
 */
export const mealSchema = z.object({
  mealId: z.string(),
  userId: z.string(),
  mealDate: isoDateSchema,
  slot: mealSlotSchema,
  imageKey: z.string(),
  caption: z.string().max(280).nullable().optional(),
  createdAt: isoDateTimeSchema,
  analysisStatus: analysisStatusSchema,
  // Present once the image worker has described the photo.
  analysis: mealAnalysisSchema.nullable().optional(),
  analyzedAt: isoDateTimeSchema.nullable().optional(),
  // Positive-only signal. Defaulted so meals written before likes existed parse.
  likeCount: z.number().int().nonnegative().default(0),
  // Who may see the plate. Defaulted to public so pre-privacy meals stay visible.
  audience: z.enum(MEAL_AUDIENCES).default('public'),
  deleting: z.boolean().optional(),
});
export type Meal = z.infer<typeof mealSchema>;

/**
 * A meal as one caller sees it in the feed. `likedByMe` is requester-specific and
 * therefore never stored on the meal itself.
 */
export const feedMealSchema = mealSchema.omit({ imageKey: true, deleting: true }).extend({
  likedByMe: z.boolean(),
  // Short-lived, server-signed URL. Clients never build image URLs.
  imageUrl: z.string(),
  author: profileSummarySchema,
});
export type FeedMeal = z.infer<typeof feedMealSchema>;
