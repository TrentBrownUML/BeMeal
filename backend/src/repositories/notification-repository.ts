import { randomUUID } from 'node:crypto';
import type {
  MealSlot,
  NotificationItem,
  NotificationList,
  NotificationType,
  ProfileSummary,
} from '@bemeal/shared';
import { NotificationEntity, UserEntity } from '../entities';
import { toProfileSummary } from '../lib/profile-view';
import { getBlockSets } from './block-repository';
import { listProfiles } from './profile-repository';

// An inbox only needs the recent window; the badge shares the same cap so it
// can never point at rows the list does not show.
const INBOX_LIMIT = 50;
const NEVER_READ = '1970-01-01T00:00:00.000Z';

export interface CreateNotificationInput {
  /** Who receives it. */
  userId: string;
  /** Who did the thing. Self-actions are ignored. */
  actorId: string;
  type: NotificationType;
  mealId?: string;
  mealSlot?: MealSlot;
}

function fallbackSummary(userId: string): ProfileSummary {
  return {
    userId,
    handle: `user_${userId.slice(0, 8)}`,
    displayName: 'Someone at the table',
    avatarUrl: null,
  };
}

/**
 * Read state is a watermark on the user record rather than a flag per row:
 * opening the inbox is a single write and a late-arriving notification stays
 * unread because its timestamp is after the watermark.
 */
async function readWatermark(userId: string): Promise<string> {
  const { data } = await UserEntity.get({ userId }).go({ consistent: true });
  return typeof data?.notificationsReadAt === 'string' ? data.notificationsReadAt : NEVER_READ;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  if (input.userId === input.actorId) return;

  await NotificationEntity.create({
    userId: input.userId,
    notificationId: randomUUID(),
    type: input.type,
    actorId: input.actorId,
    ...(input.mealId ? { mealId: input.mealId } : {}),
    ...(input.mealSlot ? { mealSlot: input.mealSlot } : {}),
  }).go();
}

/**
 * Notifications are a side effect of the action that caused them. A failed
 * write must never fail a like or follow, so the error is logged and swallowed.
 */
export async function notify(input: CreateNotificationInput): Promise<void> {
  try {
    await createNotification(input);
  } catch (error) {
    console.warn('notification_write_failed', {
      userId: input.userId,
      actorId: input.actorId,
      type: input.type,
      error,
    });
  }
}

/** Recent inbox rows, newest first, with blocked actors filtered out. */
export async function listNotifications(
  userId: string,
  limit = INBOX_LIMIT,
): Promise<NotificationList> {
  const capped = Math.min(Math.max(limit, 1), INBOX_LIMIT);
  const [readAt, { data }, blocks] = await Promise.all([
    readWatermark(userId),
    NotificationEntity.query.primary({ userId }).go({ limit: capped, order: 'desc' }),
    getBlockSets(userId),
  ]);

  const hidden = new Set([...blocks.blockedByMe, ...blocks.blockingMe]);
  const visible = data.filter((row) => !hidden.has(row.actorId));

  const profiles = await listProfiles(visible.map((row) => row.actorId));
  const summaries = new Map<string, ProfileSummary>();
  await Promise.all(
    [...new Set(visible.map((row) => row.actorId))].map(async (actorId) => {
      const profile = profiles.get(actorId);
      summaries.set(actorId, profile ? await toProfileSummary(profile) : fallbackSummary(actorId));
    }),
  );

  const notifications: NotificationItem[] = visible.map((row) => ({
    notificationId: row.notificationId,
    type: row.type as NotificationType,
    actor: summaries.get(row.actorId) ?? fallbackSummary(row.actorId),
    mealId: row.mealId ?? null,
    mealSlot: (row.mealSlot as MealSlot | undefined) ?? null,
    createdAt: row.createdAt,
    read: row.createdAt <= readAt,
  }));

  return {
    notifications,
    unreadCount: notifications.filter((item) => !item.read).length,
    nextCursor: null,
  };
}

/** Badge count, capped to the recent window so it stays a single query. */
export async function unreadNotificationCount(userId: string): Promise<number> {
  const [readAt, { data }, blocks] = await Promise.all([
    readWatermark(userId),
    NotificationEntity.query.primary({ userId }).go({
      limit: INBOX_LIMIT,
      order: 'desc',
    }),
    getBlockSets(userId),
  ]);

  const hidden = new Set([...blocks.blockedByMe, ...blocks.blockingMe]);
  return data.filter((row) => row.createdAt > readAt && !hidden.has(row.actorId)).length;
}

/**
 * Move the watermark forward to the newest row the client rendered. Passing a
 * timestamp (rather than always using now) avoids swallowing a notification
 * that raced the read request.
 */
export async function markNotificationsRead(
  userId: string,
  through?: string,
): Promise<{ readThrough: string; unreadCount: number }> {
  const current = await readWatermark(userId);
  const now = Date.now();
  const requested = through ? Date.parse(through) : Number.NaN;
  const candidateMs = Number.isFinite(requested) && requested < now ? requested : now;
  const candidate = new Date(candidateMs).toISOString();
  const readThrough = candidateMs > Date.parse(current) ? candidate : current;

  if (readThrough !== current) {
    await UserEntity.update({ userId }).set({ notificationsReadAt: readThrough }).go();
  }

  // A notification can arrive between the watermark move and this count; report
  // it honestly rather than claiming the inbox is empty.
  return { readThrough, unreadCount: await unreadNotificationCount(userId) };
}
