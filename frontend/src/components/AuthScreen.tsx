import type { ReactNode } from 'react';
import { BrandWordmark, PlateMark } from './Brand';

export function AuthScreen({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="app-backdrop min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-[31rem] flex-col px-5 pb-safe pt-safe md:border-x md:border-black/5">
        <div className="animate-fade-in flex items-center gap-2.5 pt-8">
          <PlateMark className="size-10 rounded-[0.85rem]" />
          <BrandWordmark className="text-lg" />
        </div>

        <div key={typeof title === 'string' ? title : undefined} className="animate-fade-up mt-9">
          {eyebrow ? (
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="mt-1 text-balance font-display text-[2.35rem] leading-[1.02] tracking-[-0.03em]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2.5 max-w-[32ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>

        <div className="mt-7">{children}</div>

        {footer ? <div className="mt-auto pt-8">{footer}</div> : <div className="mt-auto" />}
      </div>
    </div>
  );
}
