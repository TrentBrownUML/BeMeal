import { Link, Outlet, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { BrandWordmark } from './Brand';
import { useNotificationUnreadCount } from '@/features/notifications/useNotifications';
import { cn } from '@/lib/utils';

export function AppShell() {
  const unread = useNotificationUnreadCount().data?.count ?? 0;
  const { pathname } = useLocation();
  const onNotifications = pathname.startsWith('/notifications');
  // A plate detail earns the room for photo + context side by side; every other
  // surface keeps the phone-width rail.
  const wide = pathname.startsWith('/plate/');

  return (
    <div className="app-backdrop min-h-dvh">
      <div
        className={cn(
          'relative mx-auto flex min-h-dvh w-full flex-col bg-background shadow-lift md:border-x md:border-black/5',
          wide ? 'max-w-[31rem] lg:max-w-[66rem]' : 'max-w-[31rem]',
        )}
      >
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background pt-safe">
          <div className="flex h-14 items-center justify-between px-4 lg:px-8">
            <Link
              to="/"
              aria-label="BeMeal feed"
              className="-ml-1 flex h-11 items-center rounded-xl px-1 transition active:scale-95"
            >
              <BrandWordmark />
            </Link>

            <Link
              to="/notifications"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
              aria-current={onNotifications ? 'page' : undefined}
              className={cn(
                'relative -mr-1 grid size-11 place-items-center rounded-full transition active:scale-95',
                onNotifications
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground/80 hover:bg-accent/60',
              )}
            >
              <Bell className="size-[1.4rem]" strokeWidth={1.9} />
              {unread > 0 ? (
                <span className="absolute right-1 top-1 grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full bg-primary px-1 text-[0.6rem] font-bold leading-none text-primary-foreground ring-2 ring-background">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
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
