import { useEffect, useState } from 'react';
import { Camera, House, UserRound } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { tapHaptic } from '@/lib/haptics';

function TabItem({
  to,
  end,
  label,
  icon: Icon,
}: {
  to: string;
  end?: boolean;
  label: string;
  icon: typeof House;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={() => tapHaptic(6)}
      className="group flex h-full flex-col items-center justify-center gap-1 pt-1"
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'grid size-9 place-items-center rounded-full transition-colors duration-200',
              isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className="size-[1.35rem]" strokeWidth={isActive ? 2.4 : 1.9} />
          </span>
          <span
            className={cn(
              'text-[0.62rem] font-semibold uppercase tracking-[0.08em] transition-colors',
              isActive ? 'text-foreground' : 'text-muted-foreground/80',
            )}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}

export function BottomNav() {
  const location = useLocation();
  const [capturePressed, setCapturePressed] = useState(false);
  const onCapture = location.pathname.startsWith('/upload');

  // Clear the pressed look when the route settles.
  useEffect(() => {
    setCapturePressed(false);
  }, [location.pathname]);

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[31rem]"
    >
      <div className="pointer-events-auto border-t border-border/70 bg-background/88 pb-safe shadow-[0_-8px_30px_-24px_rgba(60,35,20,0.6)] backdrop-blur-xl">
        <div className="grid h-[4.6rem] grid-cols-3">
          <TabItem to="/" end label="Feed" icon={House} />

          <Link
            to="/upload"
            aria-label="Post a meal"
            aria-current={onCapture ? 'page' : undefined}
            onClick={() => tapHaptic(10)}
            onPointerDown={() => setCapturePressed(true)}
            onPointerUp={() => setCapturePressed(false)}
            onPointerLeave={() => setCapturePressed(false)}
            className="relative flex h-full flex-col items-center justify-center"
          >
            <span
              className={cn(
                'grid size-14 -translate-y-2 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] ring-4 ring-background transition-transform duration-200',
                (onCapture || capturePressed) && 'scale-95',
              )}
            >
              <Camera className="size-[1.45rem]" strokeWidth={2.2} />
            </span>
            <span
              className={cn(
                '-mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.08em] transition-colors',
                onCapture ? 'text-foreground' : 'text-muted-foreground/80',
              )}
            >
              Post
            </span>
          </Link>

          <TabItem to="/me" label="You" icon={UserRound} />
        </div>
      </div>
    </nav>
  );
}
