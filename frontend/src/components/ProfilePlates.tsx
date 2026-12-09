import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, LockKeyhole, Utensils } from 'lucide-react';
import { MEAL_AUDIENCE_LABELS, MEAL_SLOT_LABELS, type FeedMeal } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { useUserMeals } from '@/features/profile/useProfile';
import { formatShortDate } from '@/lib/utils';

const gridClassName = 'grid grid-cols-3 gap-1.5';

function PlateTile({ meal, profileHandle }: { meal: FeedMeal; profileHandle: string }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const friendsOnly = meal.audience === 'friends';
  const label = [
    `${MEAL_SLOT_LABELS[meal.slot]} plate`,
    formatShortDate(meal.mealDate),
    meal.caption || meal.analysis?.dishName,
    friendsOnly && MEAL_AUDIENCE_LABELS.friends,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Link
      to={`/plate/${meal.mealId}`}
      state={{ profileHandle }}
      aria-label={label}
      className="group relative aspect-square overflow-hidden rounded-lg bg-muted transition active:scale-[0.97] focus-visible:z-10"
    >
      {meal.imageUrl && failedUrl !== meal.imageUrl ? (
        <img
          src={meal.imageUrl}
          alt=""
          className="size-full object-cover transition-[filter] group-hover:brightness-90"
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(meal.imageUrl)}
        />
      ) : (
        <div className="grid size-full place-items-center text-muted-foreground">
          <Utensils className="size-5" aria-hidden />
        </div>
      )}
      {friendsOnly ? (
        <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/75 text-white">
          <LockKeyhole className="size-3" aria-hidden />
        </span>
      ) : null}
    </Link>
  );
}

export function ProfilePlatesSkeleton() {
  return (
    <div className={gridClassName} aria-busy="true" aria-label="Loading plates">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="skeleton aspect-square rounded-lg" />
      ))}
    </div>
  );
}

export function ProfilePlates({
  title,
  handle,
  empty,
  locked,
}: {
  title: string;
  handle: string;
  empty: ReactNode;
  locked?: ReactNode;
}) {
  const query = useUserMeals(handle);
  const meals = query.data?.meals ?? [];

  if (query.data?.locked && locked) return <div className="mx-4">{locked}</div>;

  return (
    <section className="px-4" aria-label={title}>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {meals.length > 1 ? (
          <Button asChild variant="link" size="sm" className="-mr-1 h-11 gap-1 px-1">
            <Link to={`/plate/${meals[0].mealId}`} state={{ profileHandle: handle }}>
              Browse plates
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </Button>
        ) : null}
      </div>

      {query.isPending ? <ProfilePlatesSkeleton /> : null}
      {meals.length > 0 ? (
        <div className={gridClassName}>
          {meals.map((meal) => (
            <PlateTile key={meal.mealId} meal={meal} profileHandle={handle} />
          ))}
        </div>
      ) : null}
      {query.data && meals.length === 0 ? empty : null}
      {query.isLoadingError ? (
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-sm font-medium">Couldn’t load plates</p>
          <Button
            variant="link"
            size="sm"
            className="-ml-1 h-11 px-1"
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : null}
    </section>
  );
}
