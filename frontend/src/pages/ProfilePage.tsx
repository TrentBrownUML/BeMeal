import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Download,
  LogOut,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { MEAL_SLOTS, MEAL_SLOT_LABELS } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/PageHeader';
import { SlotIcon } from '@/components/SlotIcon';
import { useAuth } from '@/features/auth/AuthProvider';
import { useFeed } from '@/features/feed/useFeed';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { cn, initialsFromEmail } from '@/lib/utils';

const steps = [
  {
    title: 'Post one plate',
    body: 'Snap breakfast, lunch, or dinner. One photo per meal.',
  },
  {
    title: 'Unlock the table',
    body: 'Your first plate opens everyone’s feed for the day.',
  },
  {
    title: 'See the day',
    body: 'Browse what the whole table is eating. No likes, no noise.',
  },
];

export function ProfilePage() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const feed = useFeed();
  const { canInstall, install } = useInstallPrompt();
  const [confirming, setConfirming] = useState(false);

  const posted = useMemo(() => {
    const slots = new Set<string>();
    for (const meal of feed.data?.meals ?? []) {
      if (meal.userId === user?.userId) slots.add(meal.slot);
    }
    return slots;
  }, [feed.data, user?.userId]);

  const postedCount = posted.size;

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

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Your corner"
        title="You"
        description="Your account, your plate, and the rhythm of the day."
      />

      <div className="space-y-4 px-4">
        <section className="relative overflow-hidden rounded-[1.9rem] bg-gradient-to-br from-[oklch(0.73_0.17_55)] to-[oklch(0.57_0.17_32)] p-5 text-primary-foreground shadow-lift">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-white/10"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-14 left-10 size-36 rounded-full bg-black/5"
          />
          <div className="relative flex items-center gap-3.5">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/20 text-xl font-bold ring-1 ring-white/25 backdrop-blur">
              {initialsFromEmail(user?.email)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[0.95rem] font-semibold">{user?.email ?? 'Signed in'}</p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-black/15 px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-white/90">
                <CheckCircle2 className="size-3" />
                BeMealer
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-foreground">
                <Utensils className="size-4" />
              </span>
              <h2 className="text-sm font-semibold">Today’s plates</h2>
            </div>
            <span className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
              {postedCount}/3
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {MEAL_SLOTS.map((slot) => {
              const done = posted.has(slot);
              return (
                <div
                  key={slot}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-[0.72rem] font-semibold',
                    done
                      ? 'border-transparent bg-emerald-600/10 text-emerald-700'
                      : 'border-border/70 bg-background/50 text-muted-foreground',
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="size-[1.15rem]" />
                  ) : (
                    <SlotIcon slot={slot} className="size-[1.15rem]" />
                  )}
                  {MEAL_SLOT_LABELS[slot]}
                  <span className="text-[0.56rem] font-medium uppercase tracking-wide opacity-75">
                    {done ? 'Posted' : 'Open'}
                  </span>
                </div>
              );
            })}
          </div>

          {postedCount < MEAL_SLOTS.length ? (
            <Button asChild size="sm" className="mt-3 w-full">
              <Link to="/upload">
                <Camera className="size-4" />
                Post a plate
              </Link>
            </Button>
          ) : (
            <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/8 py-2.5 text-xs font-semibold text-emerald-700">
              <Sparkles className="size-3.5" />
              All three plates posted today
            </p>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
          <div className="border-b border-border/60 px-4 py-3">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              How BeMeal works
            </p>
          </div>
          <ol className="divide-y divide-border/60">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-3 px-4 py-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[0.7rem] font-bold text-primary">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold">{step.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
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
              <ChevronRight className="size-4 text-muted-foreground" />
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

        <p className="pb-2 text-center text-[0.66rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/60">
          BeMeal · v0.1
        </p>
      </div>
    </div>
  );
}
