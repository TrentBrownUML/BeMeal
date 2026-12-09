import { useCallback, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Heart,
  LockKeyhole,
  Maximize2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, type FeedMeal, type Meal } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/PageHeader';
import { SlotIcon } from '@/components/SlotIcon';
import { useAuth } from '@/features/auth/AuthProvider';
import { useFeed, type FeedKind } from '@/features/feed/useFeed';
import { useLikeMeal } from '@/features/feed/useLikeMeal';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { ApiError } from '@/lib/api';
import {
  cn,
  formatFeedDate,
  formatShortDate,
  formatTime,
  initialsFromName,
  todayIso,
} from '@/lib/utils';

/**
 * The dish name is the only piece of the analysis the feed shows. It reads as a
 * quiet label on the plate, not a report about the person eating it.
 *
 * Cuisine is still persisted in the stored analysis (and returned by the API) for
 * future preferred-cuisine features; it is intentionally not rendered here yet.
 */
function DishLine({ meal }: { meal: FeedMeal }) {
  const analyzing = meal.analysisStatus === 'pending' || meal.analysisStatus === 'in_progress';
  const dishName = meal.analysis?.dishName;

  if (!dishName && !analyzing) return null;

  return (
    <p
      className="mb-2 flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-white/70"
      aria-live="polite"
    >
      <Sparkles className={cn('size-3.5 text-amber-200', analyzing && 'animate-soft-pulse')} />
      {dishName ?? 'Reading the plate'}
    </p>
  );
}

function MealCard({
  meal,
  mine,
  index,
  onToggleLike,
  likePending,
}: {
  meal: FeedMeal;
  mine: boolean;
  index: number;
  onToggleLike: (mealId: string, liked: boolean) => void;
  likePending: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const author = meal.author;
  const authorLabel = mine ? 'You' : author.displayName;
  const slotLabel = MEAL_SLOT_LABELS[meal.slot];

  return (
    <article
      className="animate-fade-up relative overflow-hidden rounded-[1.85rem] bg-neutral-900 shadow-lift ring-1 ring-black/5"
      style={{ animationDelay: `${Math.min(index, 4) * 70}ms` }}
    >
      <div className="relative aspect-[4/5] w-full">
        <Link
          to={`/plate/${meal.mealId}`}
          aria-label={
            mine
              ? `Open your ${slotLabel.toLowerCase()} plate`
              : `Open ${author.displayName}’s ${slotLabel.toLowerCase()} plate`
          }
          className="group absolute inset-0 block rounded-[1.85rem] focus-visible:-outline-offset-4"
        >
          {imageFailed || !meal.imageUrl ? (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent via-secondary to-muted">
              <div className="grid size-16 place-items-center rounded-full bg-card/70 text-primary shadow-soft">
                <Utensils className="size-7" />
              </div>
            </div>
          ) : (
            <img
              src={meal.imageUrl}
              alt=""
              className="absolute inset-0 size-full object-cover"
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
          <span
            aria-hidden
            className="absolute right-3.5 top-3.5 grid size-9 place-items-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition-colors group-hover:bg-black/80"
          >
            <Maximize2 className="size-4" />
          </span>
        </Link>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex min-h-16 items-center justify-between gap-2 py-3.5 pl-3.5 pr-[3.625rem]">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="frosted">
              <SlotIcon slot={meal.slot} className="size-3.5 text-white" />
              {slotLabel}
            </Badge>
            {meal.audience === 'friends' ? (
              <Badge variant="frosted">
                <LockKeyhole className="size-3 text-white" />
                Friends
              </Badge>
            ) : null}
          </div>
          <span className="shrink-0 rounded-full bg-black/25 px-2.5 py-1 text-[0.68rem] font-medium text-white/90 backdrop-blur-md">
            {formatTime(meal.createdAt)}
          </span>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4">
          <DishLine meal={meal} />

          {meal.caption ? (
            <p className="line-clamp-3 text-pretty text-[1.05rem] font-medium leading-snug text-white drop-shadow-sm">
              {meal.caption}
            </p>
          ) : null}

          <div className="mt-3 flex items-center justify-between gap-3">
            <Link
              to={`/u/${author.handle}`}
              className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-full transition active:scale-95"
              aria-label={`Open ${author.displayName}'s profile`}
            >
              {author.avatarUrl ? (
                <img
                  src={author.avatarUrl}
                  alt=""
                  className="size-7 shrink-0 rounded-full object-cover ring-1 ring-white/20"
                />
              ) : (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 text-[0.68rem] font-bold text-white ring-1 ring-white/20 backdrop-blur">
                  {initialsFromName(author.displayName)}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium text-white/85">
                  {authorLabel}
                </span>
                {mine ? (
                  <span className="block truncate text-[0.62rem] text-white/55">
                    @{author.handle}
                  </span>
                ) : null}
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                to={`/plate/${meal.mealId}#comments`}
                aria-label={
                  mine ? 'Comments on your plate' : `Comments on ${author.displayName}’s plate`
                }
                className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80 active:scale-95"
              >
                <MessageCircle className="size-4" aria-hidden />
              </Link>
              <button
                type="button"
                aria-pressed={meal.likedByMe}
                aria-label={
                  meal.likedByMe
                    ? `Remove like, ${meal.likeCount} likes`
                    : `Like this plate, ${meal.likeCount} likes`
                }
                disabled={likePending}
                onClick={() => onToggleLike(meal.mealId, !meal.likedByMe)}
                className="pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-black/60 px-3 text-xs font-semibold text-white transition hover:bg-black/80 active:scale-95 disabled:opacity-60"
              >
                <Heart
                  className={cn(
                    'size-4 transition-colors',
                    meal.likedByMe && 'fill-current text-rose-400',
                  )}
                />
                <span className="tabular-nums">{meal.likeCount}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function FeedTabs({ value, onChange }: { value: FeedKind; onChange: (kind: FeedKind) => void }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-border/70 bg-card/60 p-1">
      {(
        [
          { kind: 'friends', label: 'Friends' },
          { kind: 'popular', label: 'Popular' },
        ] as const
      ).map((tab) => (
        <button
          key={tab.kind}
          type="button"
          aria-pressed={value === tab.kind}
          onClick={() => onChange(tab.kind)}
          className={cn(
            'h-10 rounded-xl text-sm font-semibold transition',
            value === tab.kind
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground active:bg-accent/60',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="px-5 pt-6" aria-busy="true" aria-label="Loading today's meals">
      <div className="skeleton h-3 w-28 rounded-full" />
      <div className="skeleton mt-3 h-9 w-56 rounded-xl" />
      <div className="skeleton mt-5 h-12 w-full rounded-2xl" />
      <div className="skeleton mt-4 aspect-[4/5] w-full rounded-[1.85rem]" />
      <div className="skeleton mt-4 aspect-[4/5] w-full rounded-[1.85rem] opacity-60" />
    </div>
  );
}

function SlotChips({ meals }: { meals?: Meal[] }) {
  return (
    <div className="no-scrollbar mt-4 flex justify-center gap-2 overflow-x-auto px-5 pb-0.5">
      {MEAL_SLOTS.map((slot) => {
        const posted = meals?.some((meal) => meal.slot === slot) ?? false;
        return (
          <span
            key={slot}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.72rem] font-semibold',
              posted
                ? 'border-transparent bg-accent text-accent-foreground'
                : 'border-border/70 bg-card/50 text-muted-foreground',
            )}
          >
            <SlotIcon slot={slot} className="size-3.5" />
            {MEAL_SLOT_LABELS[slot]}
          </span>
        );
      })}
    </div>
  );
}

function Notice({
  icon,
  eyebrow,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-5 pt-6">
      <div className="animate-fade-up relative overflow-hidden rounded-[1.9rem] border border-border/60 bg-gradient-to-b from-accent/60 to-card p-6 text-center shadow-soft">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-primary/10"
        />
        <div className="relative mx-auto grid size-20 place-items-center rounded-full bg-primary/12">
          <div className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lift">
            {icon}
          </div>
        </div>
        <p className="mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-balance font-display text-[1.7rem] leading-tight tracking-tight">
          {title}
        </h2>
        <p className="mx-auto mt-2 max-w-[30ch] text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </div>
  );
}

export function FeedPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const kind = searchParams.get('tab') === 'popular' ? 'popular' : 'friends';
  const feed = useFeed(kind);
  const like = useLikeMeal();
  const { refetch } = feed;
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const { pull, refreshing } = usePullToRefresh(refresh, !feed.isPending);

  const locked = feed.error instanceof ApiError && feed.error.status === 403;

  function setKind(next: FeedKind) {
    const params = new URLSearchParams(searchParams);
    if (next === 'popular') params.set('tab', next);
    else params.delete('tab');
    setSearchParams(params, { replace: true });
  }

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
        style={{ height: Math.max(pull, 0), opacity: pull > 0 ? 1 : 0 }}
      >
        <div className="mt-2 grid size-9 place-items-center rounded-full border border-border/70 bg-card shadow-soft">
          <RefreshCw
            className={cn('size-4 text-primary transition-transform', refreshing && 'animate-spin')}
            style={{ transform: refreshing ? undefined : `rotate(${pull * 2.4}deg)` }}
          />
        </div>
      </div>

      <div
        className="transition-transform duration-200 ease-out"
        style={{ transform: `translateY(${pull}px)` }}
      >
        {feed.isPending ? <FeedSkeleton /> : null}

        {locked ? (
          <>
            <PageHeader eyebrow={formatShortDate(todayIso())} title="Today’s table is locked">
              <FeedTabs value={kind} onChange={setKind} />
            </PageHeader>
            <Notice
              icon={<LockKeyhole className="size-6" />}
              eyebrow="One plate opens it"
              title="Post to pull up a chair"
              description="Share one plate today and both the friends table and the popular shelf open up."
              action={
                <Button asChild size="lg" className="w-full">
                  <Link to="/upload">
                    <Camera className="size-5" />
                    Post your first plate
                  </Link>
                </Button>
              }
            />
            <SlotChips />
          </>
        ) : null}

        {feed.error && !locked ? (
          <Notice
            icon={<Utensils className="size-6" />}
            eyebrow="Off the table"
            title="We couldn’t load the feed"
            description={feed.error.message}
            action={
              <Button variant="outline" size="lg" className="w-full" onClick={() => void refetch()}>
                <RefreshCw className={cn('size-4', feed.isFetching && 'animate-spin')} />
                Try again
              </Button>
            }
          />
        ) : null}

        {feed.data && !locked ? (
          <>
            <PageHeader eyebrow={formatFeedDate(feed.data.mealDate)} title="Today’s table">
              <FeedTabs value={kind} onChange={setKind} />
            </PageHeader>

            {feed.data.meals.length === 0 ? (
              <>
                <Notice
                  icon={<Utensils className="size-6" />}
                  eyebrow={kind === 'friends' ? 'First seat' : 'The public shelf'}
                  title={kind === 'friends' ? 'No plates from your circle' : 'No public plates yet'}
                  description={
                    kind === 'friends'
                      ? 'Follow a few people, or be the first to share what you’re eating today.'
                      : 'Public plates posted today will show up here, ranked by likes.'
                  }
                  action={
                    <Button asChild size="lg" className="w-full">
                      <Link to="/upload">
                        <Camera className="size-5" />
                        Share a plate
                      </Link>
                    </Button>
                  }
                />
                <SlotChips />
              </>
            ) : (
              <div className="space-y-4 px-3.5">
                {feed.data.meals.map((meal, index) => (
                  <MealCard
                    key={meal.mealId}
                    meal={meal}
                    mine={meal.userId === user?.userId}
                    index={index}
                    onToggleLike={(mealId, liked) => like.mutate({ mealId, liked })}
                    likePending={like.isPending && like.variables?.mealId === meal.mealId}
                  />
                ))}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
