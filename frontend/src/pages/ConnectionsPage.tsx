import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, RefreshCw, Users } from 'lucide-react';
import type { ProfileSummary } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { ProfileAvatar } from '@/components/ProfileHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useConnections, useUserProfile, type ConnectionKind } from '@/features/profile/useProfile';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

function ConnectionRow({ person, isSelf }: { person: ProfileSummary; isSelf: boolean }) {
  return (
    <li>
      <Link
        to={`/u/${person.handle}`}
        className="flex items-center gap-3 px-3 py-3 transition active:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <ProfileAvatar profile={person} size="sm" tone="default" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{person.displayName}</span>
            {isSelf ? (
              <span className="rounded-full bg-accent px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.08em] text-accent-foreground">
                You
              </span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-muted-foreground">@{person.handle}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function ConnectionsSkeleton() {
  return (
    <div className="px-4 pt-6" aria-busy="true" aria-label="Loading connections">
      <div className="skeleton h-9 w-36 rounded-xl" />
      <div className="skeleton mt-4 h-11 w-full rounded-2xl" />
      <div className="mt-4 space-y-1">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="skeleton h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function ConnectionsPage({ kind }: { kind: ConnectionKind }) {
  const { handle } = useParams<{ handle: string }>();
  const { user } = useAuth();
  const profile = useUserProfile(handle);
  const connections = useConnections(handle, kind);

  if (profile.isPending) return <ConnectionsSkeleton />;

  if (profile.error || !profile.data) {
    const notFound = profile.error instanceof ApiError && profile.error.status === 404;
    return (
      <div className="px-5 pt-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Back to the feed
          </Link>
        </Button>
        <div className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-soft">
          <p className="font-display text-2xl">
            {notFound ? 'This seat is empty' : 'We couldn’t open these people'}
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
  const users = connections.data?.users ?? [];
  const title = kind === 'followers' ? 'Followers' : 'Following';
  const backTo = person.isSelf ? '/me' : `/u/${person.handle}`;

  const emptyCopy =
    kind === 'followers'
      ? {
          title: 'No followers yet',
          body: person.isSelf
            ? 'When someone follows you, they will appear here.'
            : 'When someone follows this account, they will appear here.',
        }
      : {
          title: person.isSelf ? 'You aren’t following anyone yet' : 'Not following anyone yet',
          body: person.isSelf
            ? 'Find people on the feed and follow them to fill this list.'
            : 'When this account follows someone, they will appear here.',
        };

  return (
    <div className="animate-fade-in pb-8">
      <div className="flex items-center gap-3 px-5 pt-6">
        <Link
          to={backTo}
          aria-label={person.isSelf ? 'Back to your profile' : `Back to @${person.handle}`}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-soft transition active:scale-95"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <p className="truncate text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary">
            {person.isSelf ? 'Your profile' : `@${person.handle}`}
          </p>
          <h1 className="font-display text-[1.8rem] tracking-tight">{title}</h1>
        </div>
      </div>

      <div className="mx-4 mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-border/70 bg-card/60 p-1">
        {(
          [
            { kind: 'followers' as const, label: 'Followers', count: person.followerCount },
            { kind: 'following' as const, label: 'Following', count: person.followingCount },
          ] as const
        ).map((tab) => {
          const selected = kind === tab.kind;
          return (
            <Link
              key={tab.kind}
              to={`/u/${person.handle}/${tab.kind}`}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition',
                selected
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground active:bg-accent/60',
              )}
            >
              {tab.label}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[0.62rem] font-bold tabular-nums',
                  selected ? 'bg-primary-foreground/15' : 'bg-muted',
                )}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {connections.isPending ? (
        <div className="mx-4 mt-4 space-y-1">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : connections.error ? (
        <div className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-5 text-center shadow-soft">
          <p className="text-sm font-semibold">We couldn’t load this list</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {connections.error instanceof Error
              ? connections.error.message
              : 'Try again in a moment.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void connections.refetch()}
          >
            <RefreshCw className={cn('size-4', connections.isFetching && 'animate-spin')} />
            Try again
          </Button>
        </div>
      ) : users.length === 0 ? (
        <div className="mx-4 mt-4 rounded-2xl border border-dashed border-border/80 bg-card/40 p-6 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
            <Users className="size-5" />
          </div>
          <p className="mt-3 text-sm font-semibold">{emptyCopy.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{emptyCopy.body}</p>
        </div>
      ) : (
        <ul className="mx-4 mt-4 divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
          {users.map((personSummary) => (
            <ConnectionRow
              key={personSummary.userId}
              person={personSummary}
              isSelf={personSummary.userId === user?.userId}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
