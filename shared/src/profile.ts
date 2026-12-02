import { z } from 'zod';

export const PROFILE_VISIBILITIES = ['public', 'private'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const FOLLOW_STATES = ['self', 'following', 'requested', 'none'] as const;
export type FollowState = (typeof FOLLOW_STATES)[number];

/** Lowercase, 3–20 characters, letters/numbers/underscore. */
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9_]{3,20}$/,
    'Handles are 3–20 characters: lowercase letters, numbers, and underscores.',
  );

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Add a display name.')
  .max(40, 'Display names are 40 characters or fewer.');

export const bioSchema = z.string().trim().max(160, 'Bios are 160 characters or fewer.');

/** What another account sees about a user. Never includes an email. */
export const profileSchema = z.object({
  userId: z.string(),
  handle: z.string(),
  displayName: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  visibility: z.enum(PROFILE_VISIBILITIES),
  followerCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
  postCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;

/** Compact author stamp embedded in feed and grid responses. */
export const profileSummarySchema = z.object({
  userId: z.string(),
  handle: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
});
export type ProfileSummary = z.infer<typeof profileSummarySchema>;

export const userProfileSchema = profileSchema.extend({
  isSelf: z.boolean(),
  followState: z.enum(FOLLOW_STATES),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

export const updateProfileRequestSchema = z.object({
  handle: handleSchema.optional(),
  displayName: displayNameSchema.optional(),
  bio: bioSchema.optional(),
  visibility: z.enum(PROFILE_VISIBILITIES).optional(),
});
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

export const followResponseSchema = z.object({
  followState: z.enum(FOLLOW_STATES),
  followerCount: z.number().int().nonnegative(),
});
export type FollowResponse = z.infer<typeof followResponseSchema>;

export const followRequestListSchema = z.object({
  requests: z.array(profileSummarySchema),
});
export type FollowRequestList = z.infer<typeof followRequestListSchema>;

export const followListSchema = z.object({
  users: z.array(profileSummarySchema),
  nextCursor: z.string().nullable(),
});
export type FollowList = z.infer<typeof followListSchema>;

export const handleCheckSchema = z.object({
  handle: z.string(),
  available: z.boolean(),
});
export type HandleCheck = z.infer<typeof handleCheckSchema>;

export const blockResponseSchema = z.object({
  blocked: z.boolean(),
});
export type BlockResponse = z.infer<typeof blockResponseSchema>;

export const reportRequestSchema = z.object({
  targetType: z.enum(['meal', 'user']),
  targetId: z.string(),
  reason: z.string().trim().min(1).max(500),
});
export type ReportRequest = z.infer<typeof reportRequestSchema>;
