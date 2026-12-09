import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Heart, MessageCircle, RefreshCw, UserPlus, Users } from 'lucide-react';
import { MEAL_SLOT_LABELS, type NotificationItem } from '@bemeal/shared';
import { PageHeader } from '@/components/PageHeader';
import { ProfileAvatar } from '@/components/ProfileHeader';
import { Button } from '@/components/ui/button';
import {
  useMarkNotificationsRead,
  useNotifications,
} from '@/features/notifications/useNotifications';
import { cn, formatRelativeTime } from '@/lib/utils';

const typeMeta = {
  like: { Icon: Heart, tone: 'bg-rose-100 text-rose-600' },
  comment: { Icon: MessageCircle, tone: 'bg-accent text-accent-foreground' },
  follow: { Icon: Users, tone: 'bg-accent text-accent-foreground' },
  follow_request: { Icon: UserPlus, tone: 'bg-primary text-primary-foreground' },
} as const;

function targetFor(item: NotificationItem): string {
  if (item.type === 'like') return item.mealId ? `/plate/${item.mealId}` : '/';
  if (item.type === 'comment') return item.mealId ? `/plate/${item.mealId}#comments` : '/';
  if (item.type === 'follow') return `/u/${item.actor.handle}`;
  // Private-account requests are acted on from the profile page.
  return '/me';
}

function Message({ item }: { item: NotificationItem }) {
  if (item.type === 'like' || item.type === 'comment') {
    const plate = item.mealSlot
      ? `${MEAL_SLOT_LABELS[item.mealSlot].toLowerCase()} plate`
      : 'plate';
    return (
      <>
        {item.type === 'like' ? 'liked' : 'commented on'} your {plate}
      </>
    );
  }
  if (item.type === 'follow') return <>started following you</>;
  return <>asked to follow you</>;
}

function NotificationRow({ item, index }: { item: NotificationItem; index: number }) {
  const { Icon, tone } = typeMeta[item.type];

  return (
    <Link
      to={targetFor(item)}
      className="animate-fade-up relative block"
      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
    >
      <div
        className={cn(
          'flex items-start gap-3 rounded-2xl border p-3.5 transition active:scale-[0.99]',
          item.read ? 'border-border/60 bg-card' : 'border-transparent bg-accent/55',
        )}
      >
        <span className="relative shrink-0">
          <ProfileAvatar profile={item.actor} size="sm" tone="default" />
          <span
            className={cn(
              'absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full ring-2 ring-card',
              tone,
            )}
          >
            <Icon className="size-3" strokeWidth={2.6} />
          </span>
        </span>

        <span className="min-w-0 flex-1">
          <span className="block text-pretty text-sm leading-snug">
            <span className="font-semibold">{item.actor.displayName}</span>{' '}
            <span className="text-muted-foreground">
              <Message item={item} />
            </span>
          </span>
          <span className="mt-1 flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground/70">
            {formatRelativeTime(item.createdAt)}
            {item.type === 'follow_request' ? <span className="text-primary">Review</span> : null}
          </span>
        </span>

        {!item.read ? (
          <>
            <span className="sr-only">Unread</span>
            <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          </>
        ) : null}
      </div>
    </Link>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-2 px-4" aria-busy="true" aria-label="Loading notifications">
      {Array.from({ length: 5 }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-2xl border border-border/60 p-3.5"
        >
          <div className="skeleton size-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-3/4 rounded-full" />
            <div className="skeleton h-2.5 w-16 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsPage() {
  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const markedThrough = useRef<string | null>(null);
  // Keep the unread highlight visible for this visit even after the list
  // refetches with the watermark advanced.
  const [seenUnread, setSeenUnread] = useState<Set<string> | null>(null);

  const data = notifications.data;

  useEffect(() => {
    if (!data) return;
    const unreadIds = data.notifications
      .filter((item) => !item.read)
      .map((item) => item.notificationId);
    if (unreadIds.length === 0) return;

    setSeenUnread((previous) => {
      const next = new Set(previous ?? []);
      let changed = false;
      for (const id of unreadIds) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }
      return changed ? next : previous;
    });
  }, [data]);

  useEffect(() => {
    const newest = data?.notifications[0];
    if (!data || !newest || data.unreadCount === 0) return;
    if (markedThrough.current === newest.createdAt) return;

    markedThrough.current = newest.createdAt;
    markRead.mutate(newest.createdAt);
  }, [data, markRead]);

  const isUnread = (item: NotificationItem) =>
    seenUnread ? seenUnread.has(item.notificationId) : !item.read;

  return (
    <div className="pb-6">
      <PageHeader
        eyebrow="Your table"
        title="Notifications"
        description="Comments, likes, and follows from the people around your table."
      />

      {notifications.isPending ? <NotificationsSkeleton /> : null}

      {notifications.error ? (
        <div className="px-4">
          <div className="rounded-2xl border border-border/70 bg-card p-5 text-center shadow-soft">
            <p className="font-display text-xl">We couldn’t open your inbox</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {notifications.error instanceof Error
                ? notifications.error.message
                : 'Try again in a moment.'}
            </p>
            <Button className="mt-4 w-full" onClick={() => void notifications.refetch()}>
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </div>
        </div>
      ) : null}

      {data && data.notifications.length > 0 ? (
        <div className="space-y-2 px-4">
          {data.notifications.map((item, index) => (
            <NotificationRow
              key={item.notificationId}
              item={{ ...item, read: !isUnread(item) }}
              index={index}
            />
          ))}
        </div>
      ) : null}

      {data && data.notifications.length === 0 ? (
        <div className="px-4">
          <div className="rounded-[1.9rem] border border-dashed border-border/80 bg-card/50 p-8 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
              <Bell className="size-5" />
            </div>
            <p className="mt-4 font-display text-xl">All quiet at the table</p>
            <p className="mx-auto mt-1 max-w-[28ch] text-pretty text-xs leading-relaxed text-muted-foreground">
              When someone comments on your plate, likes it, or follows you, it lands here.
            </p>
            <Button asChild variant="secondary" size="sm" className="mt-4">
              <Link to="/">Back to today’s table</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
