import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Camera, Globe2, LockKeyhole, Upload } from 'lucide-react';
import type { ProfileVisibility, UserProfile } from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner as InlineSpinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { FormAlert } from '@/components/FormAlert';
import { ProfileAvatar } from '@/components/ProfileHeader';
import { useMe } from '@/features/profile/useProfile';
import { useAvatarUpload, useUpdateProfile } from '@/features/profile/useProfileActions';
import { cn } from '@/lib/utils';

function SettingsForm({ profile }: { profile: UserProfile }) {
  const { showToast } = useToast();
  const update = useUpdateProfile();
  const avatar = useAvatarUpload();
  const fileInput = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [visibility, setVisibility] = useState<ProfileVisibility>(profile.visibility);

  function onAvatarSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    avatar.mutate(file, {
      onSuccess: () => showToast({ message: 'Photo updated', tone: 'success' }),
      onError: (error) =>
        showToast({
          message: error instanceof Error ? error.message : 'Could not upload that photo',
          tone: 'error',
        }),
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    update.mutate(
      { displayName: displayName.trim(), handle: handle.trim(), bio: bio.trim(), visibility },
      {
        onSuccess: () => showToast({ message: 'Profile saved', tone: 'success' }),
      },
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 px-5 pt-6">
        <Link
          to="/me"
          aria-label="Back to your profile"
          className="grid size-9 place-items-center rounded-full bg-card text-foreground shadow-soft"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="font-display text-[1.8rem] tracking-tight">Edit profile</h1>
      </div>

      <section className="mx-4 mt-5 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
        <div className="flex items-center gap-4">
          <ProfileAvatar profile={profile} tone="default" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Profile photo</p>
            <p className="mt-0.5 text-xs text-muted-foreground">A square photo works best.</p>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onAvatarSelected}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={avatar.isPending}
            onClick={() => fileInput.current?.click()}
          >
            {avatar.isPending ? <InlineSpinner /> : <Camera className="size-4" />}
            Change
          </Button>
        </div>
      </section>

      <form onSubmit={onSubmit} className="mt-4 space-y-4 px-4 pb-8">
        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            value={displayName}
            maxLength={40}
            required
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="handle">Handle</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              @
            </span>
            <Input
              id="handle"
              value={handle}
              maxLength={20}
              required
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="pl-8"
              onChange={(event) => setHandle(event.target.value.toLowerCase())}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            3–20 characters: lowercase letters, numbers, and underscores.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="bio">Bio</Label>
            <span className="text-[0.68rem] tabular-nums text-muted-foreground">
              {bio.length}/160
            </span>
          </div>
          <Textarea
            id="bio"
            rows={3}
            maxLength={160}
            placeholder="What do you bring to the table?"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Account visibility</legend>
          <div className="grid gap-2">
            {[
              {
                value: 'public' as const,
                icon: Globe2,
                title: 'Public',
                body: 'Anyone can find your profile and see public plates.',
              },
              {
                value: 'private' as const,
                icon: LockKeyhole,
                title: 'Private',
                body: 'Only approved followers see your plates. New plates default to friends-only.',
              },
            ].map((option) => {
              const Icon = option.icon;
              const selected = visibility === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
                    selected ? 'border-primary bg-accent/60' : 'border-border/70 bg-background/60',
                  )}
                >
                  <input
                    type="radio"
                    name="visibility"
                    value={option.value}
                    checked={selected}
                    onChange={() => setVisibility(option.value)}
                    className="sr-only"
                  />
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{option.title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {option.body}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {update.error ? <FormAlert>{update.error.message}</FormAlert> : null}
        {avatar.error ? <FormAlert>{avatar.error.message}</FormAlert> : null}

        <Button type="submit" size="lg" className="w-full" disabled={update.isPending}>
          {update.isPending ? (
            <>
              <InlineSpinner />
              Saving…
            </>
          ) : (
            <>
              <Upload className="size-4" />
              Save profile
            </>
          )}
        </Button>
      </form>
    </>
  );
}

export function SettingsPage() {
  const me = useMe();

  if (me.isPending) {
    return (
      <div className="px-4 pt-6" aria-busy="true" aria-label="Loading settings">
        <div className="skeleton h-9 w-40 rounded-xl" />
        <div className="skeleton mt-5 h-28 w-full rounded-2xl" />
        <div className="skeleton mt-4 h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (me.error || !me.data) {
    return (
      <div className="px-5 pt-6">
        <div className="rounded-2xl border border-border/70 bg-card p-5 text-center shadow-soft">
          <p className="font-display text-xl">Settings are unavailable</p>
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

  return <SettingsForm key={me.data.userId} profile={me.data} />;
}
