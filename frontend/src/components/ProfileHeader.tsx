import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, LockKeyhole } from 'lucide-react';
import type { UserProfile } from '@bemeal/shared';
import { cn, initialsFromName } from '@/lib/utils';

export function ProfileAvatar({
  profile,
  size = 'lg',
  tone = 'header',
}: {
  profile: Pick<UserProfile, 'avatarUrl' | 'displayName'>;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'header' | 'default';
}) {
  const className = {
    sm: 'size-10 text-sm',
    md: 'size-15.5 text-xl',
    lg: 'size-20 text-2xl',
  }[size];
  if (profile.avatarUrl) {
    return (
      <img
        src={profile.avatarUrl}
        alt=""
        className={cn(
          className,
          'shrink-0 rounded-full object-cover',
          tone === 'default' && 'ring-2 ring-black/5',
        )}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        className,
        'grid shrink-0 place-items-center rounded-full font-bold',
        tone === 'header'
          ? 'bg-[#dfd6ed] text-[#46355e]'
          : 'bg-accent text-accent-foreground ring-1 ring-black/5',
      )}
    >
      {initialsFromName(profile.displayName)}
    </span>
  );
}

export function ProfileHeaderSkeleton() {
  return (
    <div className="mx-5" aria-hidden="true">
      <div className="flex items-center gap-3.5">
        <div className="skeleton size-15.5 shrink-0 rounded-full" />
        <div className="grid flex-1 gap-2">
          <div className="skeleton h-6 w-24 rounded-md" />
          <div className="skeleton h-3.5 w-28 rounded-sm" />
        </div>
      </div>
      <div className="mt-5 flex h-12 items-center justify-between border-t">
        <div className="skeleton h-4 w-14 rounded-sm" />
        <div className="skeleton h-4 w-19 rounded-sm" />
        <div className="skeleton h-4 w-19 rounded-sm" />
      </div>
    </div>
  );
}

export function ProfileHeader({ profile, actions }: { profile: UserProfile; actions?: ReactNode }) {
  return (
    <section className="mx-5">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3.5">
          <ProfileAvatar profile={profile} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="min-w-0 text-[1.875rem] leading-[1.1] font-bold tracking-tight wrap-anywhere">
                {profile.displayName}
              </h1>
              {profile.visibility === 'private' ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                  <LockKeyhole className="size-3" />
                  Private
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
              @{profile.handle}
              {profile.isSelf ? (
                <>
                  {' '}
                  <BadgeCheck
                    className="inline size-4 align-text-bottom"
                    aria-label="Your account"
                    role="img"
                  />
                </>
              ) : null}
            </p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {profile.bio ? (
        <p className="mt-3 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
          {profile.bio}
        </p>
      ) : null}

      <div className="mt-5 grid grid-cols-3 gap-2 border-t pt-1.5">
        {[
          { label: 'Plates', value: profile.postCount },
          {
            label: 'Followers',
            value: profile.followerCount,
            to: `/u/${profile.handle}/followers`,
          },
          {
            label: 'Following',
            value: profile.followingCount,
            to: `/u/${profile.handle}/following`,
          },
        ].map((stat) => {
          const content = (
            <>
              <span
                className={cn(
                  'leading-none font-semibold wrap-anywhere text-foreground tabular-nums',
                  stat.value >= 10_000_000 ? 'text-sm' : 'text-xl',
                )}
              >
                {stat.value}
              </span>
              <span className="text-[0.8125rem] wrap-anywhere">{stat.label}</span>
            </>
          );

          const className =
            'flex min-h-11 min-w-0 flex-wrap content-center items-baseline justify-center gap-x-1.5 gap-y-1 text-center text-muted-foreground first:justify-start first:text-left last:justify-end last:text-right';

          return stat.to ? (
            <Link
              key={stat.label}
              to={stat.to}
              className={cn(
                className,
                'rounded-sm underline-offset-4 hover:text-foreground hover:underline',
              )}
            >
              {content}
            </Link>
          ) : (
            <div key={stat.label} className={className}>
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
