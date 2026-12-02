import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { LockKeyhole, MoreHorizontal, ShieldBan, UserMinus, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ProfilePlates } from '@/components/ProfilePlates';
import { useUserMeals, useUserProfile } from '@/features/profile/useProfile';
import { useBlock, useFollow, useReport } from '@/features/social/useSocial';
import { ApiError } from '@/lib/api';

export function UserProfilePage() {
  const { handle } = useParams<{ handle: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const profile = useUserProfile(handle);
  const meals = useUserMeals(handle);
  const follow = useFollow();
  const block = useBlock();
  const report = useReport();

  const [confirmingBlock, setConfirmingBlock] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!confirmingBlock) return;
    const timer = window.setTimeout(() => setConfirmingBlock(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingBlock]);

  if (profile.isPending) {
    return (
      <div className="px-4 pt-6" aria-busy="true" aria-label="Loading profile">
        <div className="skeleton h-[13.5rem] w-full rounded-[1.9rem]" />
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton aspect-square rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (profile.error || !profile.data) {
    const notFound = profile.error instanceof ApiError && profile.error.status === 404;
    return (
      <div className="px-5 pt-6">
        <div className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-soft">
          <p className="font-display text-2xl">
            {notFound ? 'This seat is empty' : 'We couldn’t open this profile'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {notFound
              ? 'That account does not exist, or it is not available.'
              : profile.error instanceof Error
                ? profile.error.message
                : 'Try again in a moment.'}
          </p>
          <Button className="mt-4 w-full" onClick={() => void profile.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const person = profile.data;
  if (person.isSelf) return <Navigate to="/me" replace />;

  const following = person.followState === 'following';
  const requested = person.followState === 'requested';
  const plates = meals.data?.meals ?? [];
  const locked = meals.data?.locked ?? false;

  async function onToggleBlock() {
    if (!confirmingBlock) {
      setConfirmingBlock(true);
      return;
    }
    try {
      await block.mutateAsync({ handle: person.handle, blocked: true });
      showToast({ message: `Blocked @${person.handle}`, tone: 'info' });
      navigate('/');
    } catch {
      showToast({ message: 'Could not block that account', tone: 'error' });
      setConfirmingBlock(false);
    }
  }

  return (
    <div className="animate-fade-in space-y-5 pb-6 pt-4">
      <ProfileHeader
        profile={person}
        actions={
          <>
            <Button
              size="sm"
              variant={following || requested ? 'secondary' : 'default'}
              disabled={follow.isPending}
              onClick={() =>
                follow.mutate({
                  handle: person.handle,
                  follow: !following && !requested,
                })
              }
            >
              {following ? (
                <>
                  <UserMinus className="size-4" />
                  Following
                </>
              ) : requested ? (
                <>
                  <UserPlus className="size-4" />
                  Requested
                </>
              ) : (
                <>
                  <UserPlus className="size-4" />
                  Follow
                </>
              )}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black/15 px-3 text-sm font-semibold text-white/90 transition active:scale-[0.97]"
                >
                  <MoreHorizontal className="size-4" />
                  More
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuItem
                  onSelect={(event) => {
                    // Keep the menu open for the second, confirming tap.
                    if (!confirmingBlock) {
                      event.preventDefault();
                      setConfirmingBlock(true);
                      return;
                    }
                    void onToggleBlock();
                  }}
                  className={confirmingBlock ? 'text-destructive' : undefined}
                >
                  <ShieldBan className="size-4 text-destructive" />
                  {confirmingBlock ? 'Tap again to block' : 'Block account'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setReporting(true);
                    setConfirmingBlock(false);
                  }}
                >
                  <LockKeyhole className="size-4 text-muted-foreground" />
                  Report account
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {reporting ? (
        <section className="mx-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <h2 className="text-sm font-semibold">Report @{person.handle}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Tell us what is wrong. Reports go to review; the account is not told.
          </p>
          <Textarea
            className="mt-3"
            rows={3}
            maxLength={500}
            placeholder="What happened?"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              disabled={!reason.trim() || report.isPending}
              onClick={() => {
                report.mutate(
                  { targetType: 'user', targetId: person.userId, reason: reason.trim() },
                  {
                    onSuccess: () => {
                      showToast({ message: 'Report sent', tone: 'success' });
                      setReporting(false);
                      setReason('');
                    },
                    onError: () =>
                      showToast({ message: 'Could not send the report', tone: 'error' }),
                  },
                );
              }}
            >
              Send report
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setReporting(false)}>
              Cancel
            </Button>
          </div>
        </section>
      ) : null}

      {locked ? (
        <div className="mx-4 rounded-2xl border border-border/70 bg-card p-6 text-center shadow-soft">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <LockKeyhole className="size-5" />
          </div>
          <p className="mt-3 text-sm font-semibold">This table is private</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {requested
              ? 'Your follow request is waiting for approval.'
              : 'Follow this account to see their plates.'}
          </p>
        </div>
      ) : (
        <ProfilePlates
          title="Plates"
          meals={plates}
          count={person.postCount}
          hint="Tap a plate to see it full size."
          empty={
            <div className="mx-4 rounded-2xl border border-dashed border-border/80 bg-card/40 p-6 text-center">
              <p className="text-sm font-semibold">No plates yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                When they share a plate, it will appear here.
              </p>
            </div>
          }
        />
      )}
    </div>
  );
}
