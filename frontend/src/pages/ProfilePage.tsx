import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Download,
  LayoutGrid,
  List,
  LogOut,
  Pencil,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { PlateGrid } from '@/components/PlateGrid';
import { PlateList } from '@/components/PlateList';
import { ProfileHeader, ProfileAvatar } from '@/components/ProfileHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMe, useUserMeals } from '@/features/profile/useProfile';
import { useFollowDecision, useFollowRequests } from '@/features/social/useSocial';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { cn } from '@/lib/utils';

function ProfileSkeleton() {
  return (
    <div className="px-4 pt-6" aria-busy="true" aria-label="Loading your profile">
      <div className="skeleton h-[13.5rem] w-full rounded-[1.9rem]" />
      <div className="skeleton mt-4 h-5 w-32 rounded-full" />
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="skeleton aspect-square rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { signOut } = useAuth();
  const { showToast } = useToast();
  const me = useMe();
  const meals = useUserMeals(me.data?.handle);
  const requests = useFollowRequests();
  const decision = useFollowDecision();
  const { canInstall, install } = useInstallPrompt();
  const [confirming, setConfirming] = useState(false);
  const [plateView, setPlateView] = useState<'grid' | 'list'>('grid');

  const pendingRequests = useMemo(() => requests.data?.requests ?? [], [requests.data]);

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  async function onInstall() {
    const accepted = await install();
    if (accepted) {
      showToast({ message: 'BeMeal added to your home screen', tone: 'success' });
    }
  }

  if (me.isPending) return <ProfileSkeleton />;

  if (me.error || !me.data) {
    return (
      <div className="px-5 pt-6">
        <div className="rounded-2xl border border-border/70 bg-card p-5 text-center shadow-soft">
          <p className="font-display text-xl">We couldn’t open your profile</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {me.error instanceof Error ? me.error.message : 'Try again in a moment.'}
          </p>
          <Button className="mt-4 w-full" onClick={() => void me.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const profile = me.data;
  const plates = meals.data?.meals ?? [];

  return (
    <div className="animate-fade-in space-y-5 pb-6 pt-6">
      <ProfileHeader
        profile={profile}
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/settings">
              <Pencil className="size-4" />
              Edit profile
            </Link>
          </Button>
        }
      />

      {pendingRequests.length > 0 ? (
        <section className="mx-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-foreground">
              <UserPlus className="size-4" />
            </span>
            <h2 className="text-sm font-semibold">Follow requests</h2>
            <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[0.62rem] font-bold text-primary-foreground">
              {pendingRequests.length}
            </span>
          </div>
          <ul className="mt-3 divide-y divide-border/60">
            {pendingRequests.map((requester) => (
              <li key={requester.userId} className="flex items-center gap-2.5 py-2.5">
                <ProfileAvatar profile={requester} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{requester.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">@{requester.handle}</p>
                </div>
                <Button
                  size="sm"
                  disabled={decision.isPending}
                  onClick={() => decision.mutate({ handle: requester.handle, accept: true })}
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={decision.isPending}
                  onClick={() => decision.mutate({ handle: requester.handle, accept: false })}
                >
                  Decline
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <div className="mb-2 flex items-center justify-between gap-2 px-5">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold">Your plates</h2>
            <span className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
              {profile.postCount}
            </span>
          </div>
          {plates.length > 0 ? (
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
                const selected = plateView === option.view;
                return (
                  <button
                    key={option.view}
                    type="button"
                    aria-label={`${option.label} view`}
                    aria-pressed={selected}
                    onClick={() => setPlateView(option.view)}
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
        {plateView === 'list' && plates.length > 0 ? (
          <PlateList meals={plates} />
        ) : (
          <PlateGrid
            meals={plates}
            empty={
              <div className="mx-4 rounded-2xl border border-dashed border-border/80 bg-card/40 p-6 text-center">
                <div className="mx-auto grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
                  <Camera className="size-5" />
                </div>
                <p className="mt-3 text-sm font-semibold">No plates yet</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Post one photo today and it will live here.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/upload">Share a plate</Link>
                </Button>
              </div>
            }
          />
        )}
        {plates.length > 0 ? (
          <p className="mt-2 px-5 text-[0.68rem] leading-relaxed text-muted-foreground">
            Tap a plate to see it full size, change its caption, or delete it.
          </p>
        ) : null}
      </section>

      <section className="mx-4 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
        {canInstall ? (
          <button
            type="button"
            onClick={() => void onInstall()}
            className="flex w-full items-center gap-3 border-b border-border/60 px-4 py-3.5 text-left transition active:bg-accent/50"
          >
            <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground">
              <Download className="size-4" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">Add to home screen</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Open BeMeal like a regular app.
              </span>
            </span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            showToast({ message: 'Signed out', tone: 'info' });
            signOut();
          }}
          className={cn(
            'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-destructive/5',
            confirming && 'bg-destructive/5',
          )}
        >
          <span className="grid size-9 place-items-center rounded-full bg-destructive/10 text-destructive">
            <LogOut className="size-4" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold text-destructive">
              {confirming ? 'Tap again to sign out' : 'Sign out'}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {confirming
                ? 'You can sign back in any time.'
                : 'You will need your email and password to return.'}
            </span>
          </span>
        </button>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground/60">
        <Sparkles className="size-3" />
        Thanks for sitting at the table
      </p>
    </div>
  );
}
