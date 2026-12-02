import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  eyebrow,
  title,
  description,
  className,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header className={cn('px-5 pb-4 pt-6', className)}>
      {eyebrow ? (
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="mt-1 text-balance font-display text-[2.15rem] leading-[1.04] tracking-[-0.025em]">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-[34ch] text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      {children}
    </header>
  );
}
