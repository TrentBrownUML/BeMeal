import { Link } from 'react-router-dom';
import { ChevronRight, Heart, LockKeyhole, Utensils } from 'lucide-react';
import { MEAL_SLOT_LABELS, type FeedMeal } from '@bemeal/shared';
import { SlotIcon } from './SlotIcon';
import { formatShortDate, formatTime } from '@/lib/utils';

/** A scan-friendly alternative to the grid, used on your own profile. */
export function PlateList({ meals }: { meals: FeedMeal[] }) {
  return (
    <ul className="mx-4 divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
      {meals.map((meal) => (
        <li key={meal.mealId}>
          <Link
            to={`/plate/${meal.mealId}`}
            className="flex items-center gap-3 p-2.5 transition active:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-black/5">
              {meal.imageUrl ? (
                <img
                  src={meal.imageUrl}
                  alt=""
                  className="size-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="grid size-full place-items-center bg-gradient-to-br from-accent via-secondary to-muted text-primary">
                  <Utensils className="size-4" />
                </div>
              )}
              {meal.audience === 'friends' ? (
                <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/35 text-white backdrop-blur">
                  <LockKeyhole className="size-2.5" />
                </span>
              ) : null}
            </div>

            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <SlotIcon slot={meal.slot} className="size-3" />
                {MEAL_SLOT_LABELS[meal.slot]}
                <span aria-hidden>·</span>
                {formatShortDate(meal.mealDate)}
                <span aria-hidden>·</span>
                {formatTime(meal.createdAt)}
              </p>
              <p className="mt-0.5 truncate text-sm font-medium">{meal.caption || 'No caption'}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[0.66rem] text-muted-foreground">
                <Heart
                  className={meal.likedByMe ? 'size-3 fill-current text-rose-500' : 'size-3'}
                />
                <span className="tabular-nums">{meal.likeCount}</span>
                <span aria-hidden>·</span>
                {meal.audience === 'friends' ? 'Friends only' : 'Everyone'}
              </p>
            </div>

            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
