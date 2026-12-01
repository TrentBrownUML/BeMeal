import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="space-y-4 text-center">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">This plate is empty.</h1>
        <Button asChild>
          <Link to="/">Back to the feed</Link>
        </Button>
      </div>
    </div>
  );
}
