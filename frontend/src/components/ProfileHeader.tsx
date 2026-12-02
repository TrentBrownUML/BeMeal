import type { ReactNode } from 'react';
import { BadgeCheck, LockKeyhole } from 'lucide-react';
import type { UserProfile } from '@bemeal/shared';
import { initialsFromEmail } from '@/lib/utils';

export function ProfileAvatar({
  profile,
  size = 'lg',
}: {
  profile: Pick<UserProfile, 'avatarUrl' | 'displayName'>;
  size?: 'sm' | 'lg';
}) {
  const className = size === 'lg' ? 'size-20 text-2xl' : 'size-10 text-sm';
  if (profile.avatarUrl) {
    return (
      <img
        src={profile.avatarUrl}
        alt=""
        className={`${className} shrink-0 rounded-full object-cover ring-2 ring-white/40`}
      />
    );
  }
  return (
    <span
      className={`${className} grid shrink-0 place-items-center rounded-full bg-white/20 font-bold text-white ring-1 ring-white/30`}
    >
      {initialsFromEmail(profile.displayName)}
    </span>
  );
}

export function ProfileHeader({ profile, actions }: { profile: UserProfile; actions?: ReactNode }) {
  return (
    <section className="mx-4 rounded-[1.9rem] bg-gradient-to-br from-[oklch(0.73_0.17_55)] to-[oklch(0.57_0.17_32)] p-5 text-primary-foreground shadow-lift">
      <div className="flex items-start gap-4">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-display text-[1.6rem] leading-tight tracking-tight">
              {profile.displayName}
            </h1>
            {profile.visibility === 'private' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-white/85">
                <LockKeyhole className="size-3" />
                Private
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-white/80">
            @{profile.handle}
            {profile.isSelf ? <BadgeCheck className="size-3.5" aria-label="Your account" /> : null}
          </p>
          {profile.bio ? (
            <p className="mt-2 text-pretty text-sm leading-relaxed text-white/85">{profile.bio}</p>
          ) : null}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          { label: 'Plates', value: profile.postCount },
          { label: 'Followers', value: profile.followerCount },
          { label: 'Following', value: profile.followingCount },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl bg-black/10 px-2 py-2">
            <dt className="text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-white/70">
              {stat.label}
            </dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions}</div> : null}
    </section>
  );
}
