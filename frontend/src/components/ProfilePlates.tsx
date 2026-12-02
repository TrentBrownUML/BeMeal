import { useState, type ReactNode } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import type { FeedMeal } from '@bemeal/shared';
import { PlateGrid } from './PlateGrid';
import { PlateList } from './PlateList';
import { cn } from '@/lib/utils';

/**
 * The plate collection shared by your profile and everyone else's. Both can
 * switch between the compact grid and the scan-friendly list.
 */
export function ProfilePlates({
  title,
  meals,
  count,
  empty,
  hint,
}: {
  title: string;
  meals: FeedMeal[];
  count: number;
  empty: ReactNode;
  hint?: ReactNode;
}) {
  const [view, setView] = useState<'grid' | 'list'>('grid');

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 px-5">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <span className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
            {count}
          </span>
        </div>
        {meals.length > 0 ? (
          <div
            role="group"
            aria-label="Plate layout"
            className="flex rounded-lg border border-border/70 bg-card/70 p-0.5"
          >
            {(
              [
                { view: 'grid', label: 'Grid', icon: LayoutGrid },
                { view: 'list', label: 'List', icon: List },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const selected = view === option.view;
              return (
                <button
                  key={option.view}
                  type="button"
                  aria-label={`${option.label} view`}
                  aria-pressed={selected}
                  onClick={() => setView(option.view)}
                  className={cn(
                    'grid size-7 place-items-center rounded-md transition',
                    selected
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground active:bg-accent/60',
                  )}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {view === 'list' && meals.length > 0 ? (
        <PlateList meals={meals} />
      ) : (
        <PlateGrid meals={meals} empty={empty} />
      )}

      {meals.length > 0 && hint ? (
        <p className="mt-2 px-5 text-[0.68rem] leading-relaxed text-muted-foreground">{hint}</p>
      ) : null}
    </section>
  );
}
