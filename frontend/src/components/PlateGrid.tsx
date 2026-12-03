import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LockKeyhole, Utensils } from 'lucide-react';
import type { FeedMeal } from '@bemeal/shared';
import { formatTime } from '@/lib/utils';

export function PlateGrid({ meals, empty }: { meals: FeedMeal[]; empty: ReactNode }) {
  if (meals.length === 0) return <>{empty}</>;

  return (
    <div className="grid grid-cols-3 gap-1.5 px-4">
      {meals.map((meal) => (
        <Link
          key={meal.mealId}
          to={`/plate/${meal.mealId}`}
          aria-label={meal.caption ? `Open plate: ${meal.caption}` : 'Open plate'}
          className="relative aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-black/5 transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {meal.imageUrl ? (
            <img
              src={meal.imageUrl}
              alt={meal.caption ?? `${meal.slot} plate`}
              className="size-full object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="grid size-full place-items-center bg-gradient-to-br from-accent via-secondary to-muted text-primary">
              <Utensils className="size-5" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-1.5">
            <span className="text-[0.58rem] font-semibold uppercase tracking-wide text-white/85">
              {formatTime(meal.createdAt)}
            </span>
          </div>
          {meal.audience === 'friends' ? (
            <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/60 text-white backdrop-blur">
              <LockKeyhole className="size-3" />
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
