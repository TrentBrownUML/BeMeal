import { cn } from '@/lib/utils';

/** Wordmark used in the app bar. Lowercase keeps it friendly, not corporate. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'font-display text-[1.4rem] font-semibold leading-none tracking-[-0.03em]',
        className,
      )}
    >
      bemeal<span className="text-primary">.</span>
    </span>
  );
}

/** The app icon, reused for splash/auth/footer moments. */
export function PlateMark({ className }: { className?: string }) {
  return (
    <img
      src="/icons/icon-192.png"
      alt=""
      aria-hidden
      className={cn('size-11 rounded-[0.95rem] shadow-lift', className)}
    />
  );
}
