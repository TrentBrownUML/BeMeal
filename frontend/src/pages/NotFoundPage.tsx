import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandWordmark, PlateMark } from '@/components/Brand';

export function NotFoundPage() {
  return (
    <div className="app-backdrop grid min-h-dvh place-items-center px-5 pb-safe pt-safe">
      <div className="animate-fade-up w-full max-w-sm text-center">
        <PlateMark className="mx-auto size-16 rounded-2xl" />
        <p className="mt-6 font-display text-[3.5rem] leading-none tracking-tight text-primary/30">
          404
        </p>
        <h1 className="mt-2 text-balance font-display text-2xl tracking-tight">
          This plate is empty.
        </h1>
        <p className="mx-auto mt-2 max-w-[28ch] text-pretty text-sm leading-relaxed text-muted-foreground">
          The page you’re looking for isn’t on the menu. Head back to today’s table.
        </p>
        <Button asChild size="lg" className="mt-6 w-full">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Back to the feed
          </Link>
        </Button>
        <p className="mt-6 text-xs text-muted-foreground">
          <BrandWordmark className="text-sm" />
        </p>
      </div>
    </div>
  );
}
