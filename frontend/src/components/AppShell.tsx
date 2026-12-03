import { Link, Outlet } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { BrandWordmark } from './Brand';
import { useMe } from '@/features/profile/useProfile';
import { initialsFromName } from '@/lib/utils';

export function AppShell() {
  const me = useMe();

  return (
    <div className="app-backdrop min-h-dvh">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[31rem] flex-col bg-background shadow-lift md:border-x md:border-black/5">
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 pt-safe backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between px-4">
            <Link
              to="/"
              aria-label="BeMeal feed"
              className="-ml-1 flex h-11 items-center rounded-xl px-1 transition active:scale-95"
            >
              <BrandWordmark />
            </Link>

            <Link
              to="/me"
              aria-label="Your profile"
              className="grid size-11 place-items-center overflow-hidden rounded-full bg-accent text-base font-bold text-accent-foreground ring-1 ring-black/5 transition active:scale-95"
            >
              {me.data?.avatarUrl ? (
                <img src={me.data.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                initialsFromName(me.data?.displayName)
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 pb-nav">
          <Outlet />
        </main>

        <BottomNav />
      </div>
    </div>
  );
}
