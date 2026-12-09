import { z } from 'zod';
import { isoDateTimeSchema, mealSlotSchema } from './meal';
import { profileSummarySchema } from './profile';

/**
 * Things that can land in someone's inbox. Comments and reminders will join
 * this list once those features exist; the delivery path is the same.
 */
export const NOTIFICATION_TYPES = ['like', 'follow', 'follow_request'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * One inbox row. The actor is embedded as a summary so the list is a single
 * request; `mealId` is intentionally nullable because the plate may since have
 * been deleted.
 */
export const notificationItemSchema = z.object({
  notificationId: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  actor: profileSummarySchema,
  mealId: z.string().nullable(),
  mealSlot: mealSlotSchema.nullable(),
  createdAt: isoDateTimeSchema,
  read: z.boolean(),
});
export type NotificationItem = z.infer<typeof notificationItemSchema>;

export const notificationListSchema = z.object({
  notifications: z.array(notificationItemSchema),
  unreadCount: z.number().int().nonnegative(),
  nextCursor: z.string().nullable(),
});
export type NotificationList = z.infer<typeof notificationListSchema>;

export const notificationUnreadCountSchema = z.object({
  count: z.number().int().nonnegative(),
});
export type NotificationUnreadCount = z.infer<typeof notificationUnreadCountSchema>;

/**
 * Mark everything up to `through` as read. The client passes the newest
 * timestamp it actually rendered so a notification arriving during the request
 * stays unread. Omitting it marks everything through now.
 */
export const markNotificationsReadRequestSchema = z.object({
  through: isoDateTimeSchema.optional(),
});
export type MarkNotificationsReadRequest = z.infer<typeof markNotificationsReadRequestSchema>;

export const markNotificationsReadResponseSchema = z.object({
  readThrough: isoDateTimeSchema,
  unreadCount: z.number().int().nonnegative(),
});
export type MarkNotificationsReadResponse = z.infer<typeof markNotificationsReadResponseSchema>;
