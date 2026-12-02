import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Flame,
  Flag,
  Globe2,
  Heart,
  LockKeyhole,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  MEAL_AUDIENCE_LABELS,
  MEAL_SLOT_LABELS,
  type FeedMeal,
  type MealAudience,
} from '@bemeal/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { SlotIcon } from '@/components/SlotIcon';
import { useAuth } from '@/features/auth/AuthProvider';
import { useLikeMeal } from '@/features/feed/useLikeMeal';
import { useDeleteMeal, useMeal, useUpdateMeal } from '@/features/meal/useMeal';
import { useMe } from '@/features/profile/useProfile';
import { useReport } from '@/features/social/useSocial';
import { ApiError } from '@/lib/api';
import { cn, formatShortDate, formatTime, initialsFromEmail } from '@/lib/utils';

function AnalysisSection({ meal }: { meal: FeedMeal }) {
  const analyzing = meal.analysisStatus === 'pending' || meal.analysisStatus === 'in_progress';
  const analysis = meal.analysis;

  if (!analysis && !analyzing) return null;

  return (
    <section className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className={cn('size-4 text-primary', analyzing && 'animate-soft-pulse')} />
        {analysis ? 'What’s on the plate' : 'Reading the plate'}
      </h2>

      {analysis ? (
        <>
          <p className="mt-2 font-display text-xl leading-tight">{analysis.dishName}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analysis.cuisine ? <Badge variant="outline">{analysis.cuisine}</Badge> : null}
            {analysis.caloriesEstimate != null ? (
              <Badge variant="outline">
                <Flame className="size-3" />~{analysis.caloriesEstimate} cal
              </Badge>
            ) : null}
            {analysis.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
          {analysis.suggestion ? (
            <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
              {analysis.suggestion}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The dish name, tags, and a suggestion will appear here in a moment.
        </p>
      )}
    </section>
  );
}

function ManagePlate({ meal }: { meal: FeedMeal }) {
  const me = useMe();
  const update = useUpdateMeal(meal.mealId);
  const remove = useDeleteMeal(meal.mealId);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [caption, setCaption] = useState(meal.caption ?? '');
  const [audience, setAudience] = useState<MealAudience>(meal.audience);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPrivate = me.data?.visibility === 'private';
  const dirty = caption.trim() !== (meal.caption ?? '') || audience !== meal.audience;

  useEffect(() => {
    if (isPrivate) setAudience('friends');
  }, [isPrivate]);

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = window.setTimeout(() => setConfirmingDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingDelete]);

  function save() {
    setError(null);
    update.mutate(
      { caption: caption.trim(), audience: isPrivate ? 'friends' : audience },
      {
        onSuccess: () => {
          setCaption(caption.trim());
          showToast({ message: 'Plate updated', tone: 'success' });
        },
        onError: (cause) =>
          setError(cause instanceof Error ? cause.message : 'Could not update this plate.'),
      },
    );
  }

  function onDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setError(null);
    remove.mutate(undefined, {
      onSuccess: () => {
        showToast({ message: 'Plate deleted', tone: 'info' });
        navigate('/me', { replace: true });
      },
      onError: (cause) =>
        setError(cause instanceof Error ? cause.message : 'Could not delete this plate.'),
    });
  }

  return (
    <section className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
      <h2 className="text-sm font-semibold">Manage plate</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Change the caption or who can see it. Deleting frees this meal slot so you can post again.
      </p>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="plate-caption">Caption</Label>
          <span className="text-[0.68rem] tabular-nums text-muted-foreground">
            {caption.length}/280
          </span>
        </div>
        <Textarea
          id="plate-caption"
          rows={2}
          maxLength={280}
          placeholder="What’s on the plate?"
          value={caption}
          disabled={update.isPending || remove.isPending}
          onChange={(event) => setCaption(event.target.value)}
          className="mt-2"
        />
      </div>

      <div className="mt-4">
        <Label>Who can see this?</Label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(
            [
              { value: 'public' as const, icon: Globe2 },
              { value: 'friends' as const, icon: LockKeyhole },
            ] as const
          ).map((option) => {
            const Icon = option.icon;
            const selected = audience === option.value;
            const disabled =
              update.isPending || remove.isPending || (isPrivate && option.value === 'public');
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => setAudience(option.value)}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-[0.78rem] font-semibold transition active:scale-[0.97] disabled:opacity-50',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border/70 bg-background/60 text-foreground',
                )}
              >
                <Icon className="size-4" />
                {MEAL_AUDIENCE_LABELS[option.value]}
              </button>
            );
          })}
        </div>
        {isPrivate ? (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Your account is private, so plates stay friends-only.
          </p>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/8 px-3 py-2.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" disabled={!dirty || update.isPending || remove.isPending} onClick={save}>
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        <Button
          size="sm"
          variant={confirmingDelete ? 'destructive' : 'ghost'}
          disabled={remove.isPending}
          onClick={onDelete}
          className={cn(!confirmingDelete && 'text-destructive')}
        >
          <Trash2 className="size-4" />
          {confirmingDelete ? 'Tap again to delete' : 'Delete plate'}
        </Button>
      </div>
      {confirmingDelete ? (
        <p className="mt-1.5 text-xs text-muted-foreground">
          This removes the photo and frees the slot for today.
        </p>
      ) : null}
    </section>
  );
}

function ReportPlate({ mealId }: { mealId: string }) {
  const report = useReport();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (!open) {
    return (
      <div className="mx-4 mt-4">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <Flag className="size-4" />
          Report this plate
        </Button>
      </div>
    );
  }

  return (
    <section className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
      <h2 className="text-sm font-semibold">Report this plate</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Tell us what is wrong. Reports go to review; the author is not told.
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
          onClick={() =>
            report.mutate(
              { targetType: 'meal', targetId: mealId, reason: reason.trim() },
              {
                onSuccess: () => {
                  showToast({ message: 'Report sent', tone: 'success' });
                  setOpen(false);
                  setReason('');
                },
                onError: () => showToast({ message: 'Could not send the report', tone: 'error' }),
              },
            )
          }
        >
          Send report
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}

export function PlateDetailPage() {
  const { mealId } = useParams<{ mealId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const mealQuery = useMeal(mealId);
  const like = useLikeMeal();
  const [imageFailed, setImageFailed] = useState(false);

  if (mealQuery.isPending) {
    return (
      <div className="px-4 pt-6" aria-busy="true" aria-label="Loading plate">
        <div className="skeleton h-9 w-24 rounded-xl" />
        <div className="skeleton mt-4 aspect-[4/5] w-full rounded-[1.85rem]" />
        <div className="skeleton mt-4 h-5 w-40 rounded-full" />
        <div className="skeleton mt-2 h-4 w-56 rounded-full" />
      </div>
    );
  }

  if (mealQuery.error || !mealQuery.data) {
    const notFound = mealQuery.error instanceof ApiError && mealQuery.error.status === 404;
    return (
      <div className="px-5 pt-6">
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-soft">
          <p className="font-display text-2xl">
            {notFound ? 'This plate is off the table' : 'We couldn’t open this plate'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {notFound
              ? 'It may have been deleted, or it is not available to you.'
              : mealQuery.error instanceof Error
                ? mealQuery.error.message
                : 'Try again in a moment.'}
          </p>
          <Button className="mt-4 w-full" onClick={() => void mealQuery.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const meal = mealQuery.data.meal;
  const mine = meal.userId === user?.userId;
  const author = meal.author;

  return (
    <div className="animate-fade-in pb-8">
      <div className="flex items-center justify-between px-4 pt-3">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        {mine ? <Badge variant="outline">Your plate</Badge> : null}
      </div>

      <article className="mx-3.5 mt-2 overflow-hidden rounded-[1.85rem] bg-neutral-900 shadow-lift ring-1 ring-black/5">
        <div className="relative aspect-[4/5] w-full">
          {imageFailed || !meal.imageUrl ? (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent via-secondary to-muted">
              <div className="grid size-16 place-items-center rounded-full bg-card/70 text-primary shadow-soft">
                <Utensils className="size-7" />
              </div>
            </div>
          ) : (
            <img
              src={meal.imageUrl}
              alt={meal.caption ?? `${MEAL_SLOT_LABELS[meal.slot]} photo`}
              className="absolute inset-0 size-full object-cover"
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="frosted">
                <SlotIcon slot={meal.slot} className="size-3.5 text-white" />
                {MEAL_SLOT_LABELS[meal.slot]}
              </Badge>
              <Badge variant="frosted">
                {meal.audience === 'friends' ? (
                  <LockKeyhole className="size-3 text-white" />
                ) : (
                  <Globe2 className="size-3 text-white" />
                )}
                {MEAL_AUDIENCE_LABELS[meal.audience]}
              </Badge>
            </div>
            <span className="rounded-full bg-black/25 px-2.5 py-1 text-[0.68rem] font-medium text-white/90 backdrop-blur-md">
              {formatTime(meal.createdAt)}
            </span>
          </div>
        </div>
      </article>

      <div className="mt-4 px-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={`/u/${author.handle}`}
            className="flex min-w-0 items-center gap-2 rounded-full transition active:scale-95"
            aria-label={`Open ${author.displayName}'s profile`}
          >
            {author.avatarUrl ? (
              <img
                src={author.avatarUrl}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover ring-1 ring-black/5"
              />
            ) : (
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground ring-1 ring-black/5">
                {initialsFromEmail(author.displayName)}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">
                {mine ? 'You' : author.displayName}
              </span>
              <span className="block truncate text-xs text-muted-foreground">@{author.handle}</span>
            </span>
          </Link>

          <button
            type="button"
            aria-pressed={meal.likedByMe}
            aria-label={
              meal.likedByMe
                ? `Remove like, ${meal.likeCount} likes`
                : `Like this plate, ${meal.likeCount} likes`
            }
            disabled={like.isPending}
            onClick={() => like.mutate({ mealId: meal.mealId, liked: !meal.likedByMe })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-card px-3.5 py-2 text-xs font-semibold shadow-sm transition active:scale-95 disabled:opacity-60"
          >
            <Heart className={cn('size-4', meal.likedByMe && 'fill-current text-rose-500')} />
            <span className="tabular-nums">{meal.likeCount}</span>
          </button>
        </div>

        <p
          className={cn(
            'mt-4 text-pretty text-[1.05rem] font-medium leading-snug',
            !meal.caption && 'italic text-muted-foreground',
          )}
        >
          {meal.caption || (mine ? 'No caption yet.' : 'No caption.')}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatShortDate(meal.mealDate)} · {formatTime(meal.createdAt)}
        </p>
      </div>

      <AnalysisSection meal={meal} />
      {mine ? <ManagePlate meal={meal} /> : <ReportPlate mealId={meal.mealId} />}
    </div>
  );
}
