import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Flag,
  Globe2,
  Heart,
  House,
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Share2,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  MEAL_AUDIENCE_LABELS,
  MEAL_SLOT_LABELS,
  type FeedMeal,
  type MealAnalysis,
  type MealAudience,
} from '@bemeal/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { cn, formatShortDate, formatTime, initialsFromName } from '@/lib/utils';

/**
 * One quiet, optional read of the photo. The caption is the plate's title; this
 * is a guess the person can open, never a report about the meal.
 */
function PlateNotes({ analysis }: { analysis: MealAnalysis }) {
  if (!analysis.dishName && analysis.tags.length === 0) return null;

  return (
    <details className="group mx-4 mt-4 border-t border-border/60 pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
        <Sparkles className="size-3.5 text-primary" aria-hidden />
        What the kitchen saw
        <ChevronDown
          className="ml-auto size-4 transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="pb-1 pl-6">
        {analysis.dishName ? (
          <p className="text-sm font-semibold leading-snug">{analysis.dishName}</p>
        ) : null}
        {analysis.tags.length > 0 ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {analysis.tags.join(' · ')}
          </p>
        ) : null}
        <p className="mt-2 text-[0.72rem] leading-relaxed text-muted-foreground">
          A guess from the photo, not a review of the meal.
        </p>
      </div>
    </details>
  );
}

function ManagePlate({ meal, onClose }: { meal: FeedMeal; onClose: () => void }) {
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
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Edit plate</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Change the caption or who can see it. Deleting frees this meal slot so you can post
            again.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 -mt-2 shrink-0"
          aria-label="Close editor"
          disabled={update.isPending || remove.isPending}
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>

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
                  'flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-[0.78rem] font-semibold transition active:scale-[0.97] disabled:opacity-50',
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
        <Button
          size="sm"
          className="h-11"
          disabled={!dirty || update.isPending || remove.isPending}
          onClick={save}
        >
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        <Button
          size="sm"
          variant={confirmingDelete ? 'destructive' : 'ghost'}
          className={cn('h-11', !confirmingDelete && 'text-destructive')}
          disabled={remove.isPending}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
          {confirmingDelete ? 'Tap again to delete' : 'Delete plate'}
        </Button>
      </div>
      {confirmingDelete ? (
        <p className="mt-1.5 text-xs text-muted-foreground" role="status" aria-live="polite">
          This removes the photo and frees the slot for today.
        </p>
      ) : null}
    </section>
  );
}

function ReportPlate({ mealId, onClose }: { mealId: string; onClose: () => void }) {
  const report = useReport();
  const { showToast } = useToast();
  const [reason, setReason] = useState('');

  return (
    <section className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Report this plate</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Tell us what is wrong. Reports go to review; the author is not told.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 -mt-2 shrink-0"
          aria-label="Close report form"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>
      <Textarea
        className="mt-3"
        rows={3}
        maxLength={500}
        placeholder="What happened?"
        value={reason}
        autoFocus
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          className="h-11"
          disabled={!reason.trim() || report.isPending}
          onClick={() =>
            report.mutate(
              { targetType: 'meal', targetId: mealId, reason: reason.trim() },
              {
                onSuccess: () => {
                  showToast({ message: 'Report sent', tone: 'success' });
                  setReason('');
                  onClose();
                },
                onError: () => showToast({ message: 'Could not send the report', tone: 'error' }),
              },
            )
          }
        >
          Send report
        </Button>
        <Button size="sm" variant="ghost" className="h-11" onClick={onClose}>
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
  const { showToast } = useToast();
  const [imageFailed, setImageFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImageFailed(false);
    setEditing(false);
    setReporting(false);
  }, [mealId]);

  useEffect(() => {
    if (editing) editorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [editing]);

  useEffect(() => {
    if (!reporting) return;
    // The Radix menu restores focus to its trigger as it closes; wait for that
    // before moving the report form into view.
    const timer = window.setTimeout(
      () => reportRef.current?.scrollIntoView({ block: 'nearest' }),
      60,
    );
    return () => window.clearTimeout(timer);
  }, [reporting]);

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
    const title = notFound ? 'This plate is off the table' : 'We couldn’t open this plate';
    const message = notFound
      ? 'It may have been deleted, or it is not available to you.'
      : mealQuery.error instanceof Error
        ? mealQuery.error.message
        : 'Try again in a moment.';

    return (
      <div className="px-4 pt-6">
        <Button variant="ghost" size="sm" className="-ml-2 mb-4 h-11" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-soft">
          <h1 className="font-display text-2xl text-balance">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          {notFound ? (
            <>
              <Button asChild className="mt-4 w-full">
                <Link to="/">Back to today’s table</Link>
              </Button>
              <Button
                variant="outline"
                className="mt-2 w-full"
                onClick={() => void mealQuery.refetch()}
              >
                Try again
              </Button>
            </>
          ) : (
            <>
              <Button className="mt-4 w-full" onClick={() => void mealQuery.refetch()}>
                Try again
              </Button>
              <Button asChild variant="outline" className="mt-2 w-full">
                <Link to="/">Back to today’s table</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  const meal = mealQuery.data.meal;
  const mine = meal.userId === user?.userId;
  const author = meal.author;
  const slotLabel = MEAL_SLOT_LABELS[meal.slot];

  async function sharePlate() {
    const url = `${window.location.origin}/plate/${meal.mealId}`;
    const title = meal.caption ?? `${author.displayName}’s ${slotLabel.toLowerCase()} plate`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: `A plate from ${author.displayName}`, url });
        return;
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast({ message: 'Link copied', tone: 'success' });
    } catch {
      showToast({ message: 'Could not copy the link', tone: 'error' });
    }
  }

  return (
    <div className="animate-fade-in pb-8">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <Button variant="ghost" size="sm" className="-ml-2 h-11" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Share this plate"
            onClick={() => void sharePlate()}
          >
            <Share2 className="size-5" />
          </Button>
          {mine ? (
            <Button
              variant="outline"
              size="sm"
              className="h-11"
              aria-expanded={editing}
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil className="size-4" />
              {editing ? 'Done' : 'Edit plate'}
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More options">
                  <MoreHorizontal className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setReporting(true)}
                >
                  <Flag className="size-4" />
                  Report this plate
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <article className="mx-4 mt-2 overflow-hidden rounded-[1.85rem] bg-neutral-900 shadow-lift ring-1 ring-black/5">
        <div className="relative aspect-[4/5] w-full md:aspect-[4/3]">
          {imageFailed || !meal.imageUrl ? (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent via-secondary to-muted">
              <div className="grid size-16 place-items-center rounded-full bg-card/70 text-primary shadow-soft">
                <Utensils className="size-7" />
              </div>
            </div>
          ) : (
            <img
              src={meal.imageUrl}
              alt={
                mine
                  ? `Your ${slotLabel.toLowerCase()} plate`
                  : `${author.displayName}’s ${slotLabel.toLowerCase()} plate`
              }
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
                {slotLabel}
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
            <span className="shrink-0 whitespace-nowrap rounded-full bg-black/60 px-2.5 py-1 text-[0.7rem] font-medium text-white/95 backdrop-blur-md">
              {formatTime(meal.createdAt)}
            </span>
          </div>
        </div>
      </article>

      <div className="mt-4 px-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={`/u/${author.handle}`}
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-full py-1 transition active:scale-95"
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
                {initialsFromName(author.displayName)}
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
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-card px-3.5 py-2 text-xs font-semibold shadow-sm transition active:scale-95 disabled:opacity-60"
          >
            <Heart className={cn('size-4', meal.likedByMe && 'fill-current text-rose-500')} />
            <span className="tabular-nums">{meal.likeCount}</span>
          </button>
        </div>

        {meal.caption ? (
          <h1 className="mt-4 text-balance text-[1.1rem] font-medium leading-snug">
            {meal.caption}
          </h1>
        ) : (
          <>
            <h1 className="sr-only">{mine ? 'Your plate' : `Plate by ${author.displayName}`}</h1>
            <p className="mt-4 text-[1.05rem] font-medium italic leading-snug text-muted-foreground">
              {mine ? 'No caption yet.' : 'No caption.'}
            </p>
          </>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{formatShortDate(meal.mealDate)}</p>
      </div>

      {meal.analysis ? <PlateNotes analysis={meal.analysis} /> : null}

      {editing ? (
        <div ref={editorRef}>
          <ManagePlate meal={meal} onClose={() => setEditing(false)} />
        </div>
      ) : null}

      {reporting ? (
        <div ref={reportRef}>
          <ReportPlate mealId={meal.mealId} onClose={() => setReporting(false)} />
        </div>
      ) : null}

      <div className="mt-6 px-4">
        <Button asChild variant="ghost" className="w-full justify-center text-muted-foreground">
          <Link to="/">
            <House className="size-4" />
            Back to today’s table
          </Link>
        </Button>
      </div>
    </div>
  );
}
