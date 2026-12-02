import { BrandWordmark, PlateMark } from './Brand';

export function Splash({ label = 'Setting the table…' }: { label?: string }) {
  return (
    <div className="app-backdrop grid min-h-dvh place-items-center">
      <div className="animate-fade-in flex flex-col items-center gap-3">
        <PlateMark className="size-16 animate-soft-pulse rounded-2xl" />
        <BrandWordmark className="text-xl" />
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
