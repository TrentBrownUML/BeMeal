import { useCallback, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Flame, Globe, LockKeyhole, RefreshCw, Sparkles, Utensils } from 'lucide-react';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, type Meal } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/PageHeader';
import { SlotIcon } from '@/components/SlotIcon';
import { useAuth } from '@/features/auth/AuthProvider';
import { useFeed } from '@/features/feed/useFeed';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { ApiError } from '@/lib/api';
import { imageUrl } from '@/lib/env';
import {
  cn,
  formatFeedDate,
  formatShortDate,
  formatTime,
  initialsFromEmail,
  pluralize,
  todayIso,
} from '@/lib/utils';

function MetaPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[0.72rem] font-semibold text-white/90 ring-1 ring-inset ring-white/10">
      {icon}
      {children}
    </span>
  );
}

/**
 * The analysis worker's read on the plate. Kept below the photo so long dish
 * names wrap instead of being clipped by an image caption.
 */
function MealAnalysisPanel({ meal }: { meal: Meal }) {
  const analyzing = meal.analysisStatus === 'pending' || meal.analysisStatus === 'in_progress';
  const analysis = meal.analysis;

  if (!analyzing && !analysis) return null;

  return (
    <div className="px-4 pb-4 pt-3.5">
      {analyzing ? (
        <div aria-live="polite">
          <p className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-amber-200/80">
            <Sparkles className="size-3.5 animate-soft-pulse" />
            Reading the plate
          </p>
          <div className="mt-2.5 h-5 w-3/5 animate-pulse rounded-full bg-white/10" />
          <div className="mt-3 flex gap-1.5">
            <div className="h-6 w-24 animate-pulse rounded-full bg-white/10" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-white/10" />
          </div>
        </div>
      ) : analysis ? (
        <>
          <div className="flex items-start gap-2">
            <Sparkles className="mt-1.5 size-3.5 shrink-0 text-amber-200" />
            <h2 className="text-pretty font-display text-[1.28rem] leading-[1.16] tracking-tight text-white">
              {analysis.dishName}
            </h2>
          </div>

          {analysis.caloriesEstimate != null || analysis.cuisine ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {analysis.caloriesEstimate != null ? (
                <MetaPill icon={<Flame className="size-3.5 text-amber-300" />}>
                  ~{analysis.caloriesEstimate.toLocaleString()} kcal
                </MetaPill>
              ) : null}
              {analysis.cuisine ? (
                <MetaPill icon={<Globe className="size-3.5 text-white/60" />}>
                  {analysis.cuisine}
                </MetaPill>
              ) : null}
            </div>
          ) : null}

          {analysis.tags.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {analysis.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[0.65rem] font-medium text-white/55"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}

          {analysis.suggestion ? (
            <p className="mt-2.5 line-clamp-2 text-[0.78rem] leading-relaxed text-white/60">
              {analysis.suggestion}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function MealCard({ meal, mine, index }: { meal: Meal; mine: boolean; index: number }) {
  const { user } = useAuth();
  const [imageFailed, setImageFailed] = useState(false);
  const author = mine ? 'You' : 'Table guest';
  const initial = mine ? initialsFromEmail(user?.email) : meal.userId.slice(0, 1).toUpperCase();

  return (
    <article
      className="animate-fade-up relative overflow-hidden rounded-[1.85rem] bg-neutral-900 shadow-lift ring-1 ring-black/5"
      style={{ animationDelay: `${Math.min(index, 4) * 70}ms` }}
    >
      <div className="relative aspect-[4/5] w-full">
        {imageFailed ? (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent via-secondary to-muted">
            <div className="grid size-16 place-items-center rounded-full bg-card/70 text-primary shadow-soft">
              <Utensils className="size-7" />
            </div>
          </div>
        ) : (
          <img
            src={imageUrl(meal.imageKey)}
            alt={meal.caption ?? `${MEAL_SLOT_LABELS[meal.slot]} photo`}
            className="absolute inset-0 size-full object-cover"
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
          <Badge variant="frosted">
            <SlotIcon slot={meal.slot} className="size-3.5 text-white" />
            {MEAL_SLOT_LABELS[meal.slot]}
          </Badge>
          <span className="rounded-full bg-black/25 px-2.5 py-1 text-[0.68rem] font-medium text-white/90 backdrop-blur-md">
            {formatTime(meal.createdAt)}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-4">
          {meal.caption ? (
            <p className="line-clamp-3 text-pretty text-[1.05rem] font-medium leading-snug text-white drop-shadow-sm">
              {meal.caption}
            </p>
          ) : null}

          <div className="mt-3 flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 text-[0.68rem] font-bold text-white ring-1 ring-white/20 backdrop-blur">
              {initial}
            </span>
            <span className="text-xs font-medium text-white/85">{author}</span>
          </div>
        </div>
      </div>

      <MealAnalysisPanel meal={meal} />
    </article>
  );
}

function SlotSummary({ meals }: { meals: Meal[] }) {
  return (
    <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-0.5">
      {MEAL_SLOTS.map((slot) => {
        const count = meals.filter((meal) => meal.slot === slot).length;
        return (
          <span
            key={slot}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.72rem] font-semibold',
              count > 0
                ? 'border-transparent bg-accent text-accent-foreground'
                : 'border-border/70 bg-card/50 text-muted-foreground',
            )}
          >
            <SlotIcon slot={slot} className="size-3.5" />
            {MEAL_SLOT_LABELS[slot]}
            <span
              className={cn(
                'grid h-4.5 min-w-5 place-items-center rounded-full px-1 text-[0.62rem] font-bold',
                count > 0 ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              {count}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="px-5 pt-6" aria-busy="true" aria-label="Loading today's meals">
      <div className="skeleton h-3 w-28 rounded-full" />
      <div className="skeleton mt-3 h-9 w-56 rounded-xl" />
      <div className="skeleton mt-3 h-4 w-40 rounded-full" />
      <div className="mt-4 flex gap-2">
        <div className="skeleton h-7 w-24 rounded-full" />
        <div className="skeleton h-7 w-20 rounded-full" />
        <div className="skeleton h-7 w-24 rounded-full" />
      </div>
      <div className="skeleton mt-5 aspect-[4/5] w-full rounded-[1.85rem]" />
      <div className="skeleton mt-4 aspect-[4/5] w-full rounded-[1.85rem] opacity-60" />
    </div>
  );
}

function WaitingSlots({ locked }: { locked: boolean }) {
  return (
    <div className="px-5 pt-5">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Waiting at the table
        </p>
        <span className="text-[0.68rem] font-semibold tabular-nums text-muted-foreground/70">
          0/3
        </span>
      </div>
      <div className="space-y-2">
        {MEAL_SLOTS.map((slot) => (
          <div
            key={slot}
            className="flex items-center gap-3 rounded-2xl border border-dashed border-border/80 bg-card/40 px-3.5 py-3"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground/70">
              <SlotIcon slot={slot} className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{MEAL_SLOT_LABELS[slot]}</p>
              <p className="text-xs text-muted-foreground">No plate yet</p>
            </div>
            {locked ? <LockKeyhole className="size-3.5 text-muted-foreground/40" /> : null}
          </div>
        ))}
      </div>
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
  const feed = useFeed();
  const { refetch } = feed;
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const { pull, refreshing } = usePullToRefresh(refresh, !feed.isPending);

  const locked = feed.error instanceof ApiError && feed.error.status === 403;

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
            <Notice
              icon={<LockKeyhole className="size-6" />}
              eyebrow={formatShortDate(todayIso())}
              title="Today’s table is locked"
              description="Share one plate and the whole day opens up. It only takes a photo."
              action={
                <Button asChild size="lg" className="w-full">
                  <Link to="/upload">
                    <Camera className="size-5" />
                    Post your first plate
                  </Link>
                </Button>
              }
            />
            <WaitingSlots locked />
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
            <PageHeader
              eyebrow={formatFeedDate(feed.data.mealDate)}
              title="Today’s table"
              description={
                feed.data.meals.length > 0
                  ? `${pluralize(feed.data.meals.length, 'plate')} shared so far. Pull down for the latest.`
                  : undefined
              }
            >
              {feed.data.meals.length > 0 ? <SlotSummary meals={feed.data.meals} /> : null}
            </PageHeader>

            {feed.data.meals.length === 0 ? (
              <>
                <Notice
                  icon={<Utensils className="size-6" />}
                  eyebrow="First seat"
                  title="No plates yet"
                  description="The table is quiet. Be the first to share what you’re eating today."
                  action={
                    <Button asChild size="lg" className="w-full">
                      <Link to="/upload">
                        <Camera className="size-5" />
                        Share a plate
                      </Link>
                    </Button>
                  }
                />
                <WaitingSlots locked={false} />
              </>
            ) : (
              <div className="space-y-4 px-3.5">
                {feed.data.meals.map((meal, index) => (
                  <MealCard
                    key={meal.mealId}
                    meal={meal}
                    mine={meal.userId === user?.userId}
                    index={index}
                  />
                ))}
                <p className="pb-2 pt-3 text-center text-[0.7rem] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
                  That’s the table for today
                </p>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
