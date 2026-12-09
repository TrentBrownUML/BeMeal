import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type TouchEvent,
} from 'react';
import { Link, useLocation, useNavigate, useParams, type Location } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Globe2,
  Heart,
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
import { PlateComments } from '@/features/meal/PlateComments';
import { useDeleteMeal, useMeal, useUpdateMeal } from '@/features/meal/useMeal';
import { useMe, useUserMeals } from '@/features/profile/useProfile';
import { useReport } from '@/features/social/useSocial';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { ApiError } from '@/lib/api';
import { cn, formatShortDate, formatTime, initialsFromName } from '@/lib/utils';

function PlateNotes({
  analysis,
  onToggle,
}: {
  analysis: MealAnalysis;
  onToggle: (open: boolean) => void;
}) {
  return (
    <details
      className="group mx-4 mt-5 border-t border-border/60 pt-1 lg:mx-0"
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-xs font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
        <Sparkles className="size-3.5 text-primary" aria-hidden />
        What the kitchen saw
        <ChevronDown
          className="ml-auto size-4 transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-2.5 pb-1 pl-6 text-xs leading-relaxed wrap-anywhere [&_dt]:text-muted-foreground">
        <div>
          <dt>Dish</dt>
          <dd>{analysis.dishName}</dd>
        </div>
        <div>
          <dt>Cuisine</dt>
          <dd>{analysis.cuisine ?? 'Unknown'}</dd>
        </div>
        <div>
          <dt>Meal slot guess</dt>
          <dd>{MEAL_SLOT_LABELS[analysis.mealSlotGuess]}</dd>
        </div>
        <div>
          <dt>Estimated calories</dt>
          <dd className="tabular-nums">
            {analysis.caloriesEstimate == null
              ? 'Unavailable'
              : `${analysis.caloriesEstimate.toLocaleString('en-US')} kcal`}
          </dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd className="tabular-nums">{Math.round(analysis.confidence * 100)}%</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd>{analysis.model}</dd>
        </div>
        <div className="col-span-2">
          <dt>Tags</dt>
          <dd>{analysis.tags.join(' · ') || 'None'}</dd>
        </div>
        <div className="col-span-2">
          <dt>Suggestion</dt>
          <dd>{analysis.suggestion}</dd>
        </div>
      </dl>
    </details>
  );
}

type PendingExit = { kind: 'close' } | { kind: 'back' } | { kind: 'link'; href: string } | null;

type EditorHandle = {
  requestClose: () => void;
  requestBack: () => void;
};

function ManagePlate({
  meal,
  onClose,
  onNavigate,
  fromProfile,
  ref,
}: {
  meal: FeedMeal;
  onClose: () => void;
  onNavigate: (href: string) => void;
  fromProfile: boolean;
  ref?: Ref<EditorHandle>;
}) {
  const me = useMe();
  const update = useUpdateMeal(meal.mealId);
  const remove = useDeleteMeal(meal.mealId);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [caption, setCaption] = useState(meal.caption ?? '');
  const [audience, setAudience] = useState<MealAudience>(meal.audience);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [pendingExit, setPendingExit] = useState<PendingExit>(null);
  const [error, setError] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const discardRef = useRef<HTMLDivElement>(null);

  const isPrivate = me.data?.visibility === 'private';
  const dirty = caption.trim() !== (meal.caption ?? '') || audience !== meal.audience;

  const { dismiss, release, rearm, exitBack } = useUnsavedChangesGuard(dirty, (href) => {
    setPendingExit(href ? { kind: 'link', href } : { kind: 'back' });
    setConfirmingDiscard(true);
  });

  const requestClose = useCallback(() => {
    if (dirty) {
      setPendingExit({ kind: 'close' });
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  }, [dirty, onClose]);

  const requestBack = useCallback(() => {
    if (dirty) {
      setPendingExit({ kind: 'back' });
      setConfirmingDiscard(true);
      return;
    }
    exitBack();
  }, [dirty, exitBack]);

  useImperativeHandle(ref, () => ({ requestClose, requestBack }), [requestClose, requestBack]);

  function keepEditing() {
    setConfirmingDiscard(false);
    setPendingExit(null);
    rearm();
    requestAnimationFrame(() => sectionRef.current?.focus({ preventScroll: true }));
  }

  function discardChanges() {
    const exit = pendingExit;
    setConfirmingDiscard(false);
    setPendingExit(null);

    if (exit?.kind === 'link') {
      dismiss();
      onNavigate(exit.href);
      return;
    }
    if (exit?.kind === 'back') {
      exitBack();
      return;
    }
    release();
    onClose();
  }

  useEffect(() => {
    if (isPrivate) setAudience('friends');
  }, [isPrivate]);

  useEffect(() => {
    // Move focus into the panel for keyboard and screen-reader users without
    // summoning the on-screen keyboard the moment Edit is tapped.
    sectionRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!confirmingDiscard) return;
    // The confirm can be triggered from the header's Done, which is scrolled
    // away from the panel; bring the question to the person.
    discardRef.current?.scrollIntoView({ block: 'center' });
    discardRef.current?.focus({ preventScroll: true });
  }, [confirmingDiscard]);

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
          release();
          onClose();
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
        if (fromProfile) {
          exitBack();
          return;
        }
        dismiss();
        navigate('/me', { replace: true });
      },
      onError: (cause) =>
        setError(cause instanceof Error ? cause.message : 'Could not delete this plate.'),
    });
  }

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="plate-editor-title"
      className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:mx-0"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="plate-editor-title" className="text-sm font-semibold">
            Edit plate
          </h2>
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
          onClick={requestClose}
        >
          <X className="size-4" />
        </Button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="plate-caption-input">Caption</Label>
          <span className="text-xs tabular-nums text-muted-foreground">{caption.length}/280</span>
        </div>
        <Textarea
          id="plate-caption-input"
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

      {confirmingDiscard ? (
        <div
          ref={discardRef}
          tabIndex={-1}
          className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          role="alert"
        >
          <p className="text-sm font-semibold">Discard your changes?</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Your caption and audience edit will be lost.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-11" onClick={keepEditing}>
              Keep editing
            </Button>
            <Button size="sm" variant="destructive" className="h-11" onClick={discardChanges}>
              Discard
            </Button>
          </div>
        </div>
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
    <section
      aria-labelledby="plate-report-title"
      className="mx-4 mt-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft lg:mx-0"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="plate-report-title" className="text-sm font-semibold">
            Report this plate
          </h2>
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
      <div className="mt-3">
        <Label htmlFor="report-reason">What happened?</Label>
        <Textarea
          id="report-reason"
          className="mt-2"
          rows={3}
          maxLength={500}
          placeholder="Add any details that help."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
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
  const { state } = useLocation() as Location<{ profileHandle?: string } | null>;
  const profileHandle = state?.profileHandle;
  const profileMeals = useUserMeals(profileHandle);
  const { user } = useAuth();
  const mealQuery = useMeal(mealId);
  const like = useLikeMeal();
  const { showToast } = useToast();
  const [failedImage, setFailedImage] = useState<string>();
  const [loadedImage, setLoadedImage] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const editorApi = useRef<EditorHandle>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const editTriggerRef = useRef<HTMLButtonElement>(null);
  const reportTriggerRef = useRef<HTMLButtonElement>(null);
  const captionToggleRef = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const plates = profileMeals.data?.meals ?? [];
  const plateIndex = plates.findIndex((plate) => plate.mealId === mealId);
  const canBrowse = plateIndex !== -1 && plates.length > 1;
  const browsingPaused = editing || reporting;

  const closeEditor = useCallback(() => {
    setEditing(false);
    requestAnimationFrame(() => editTriggerRef.current?.focus({ preventScroll: true }));
  }, []);

  const closeReport = useCallback(() => {
    setReporting(false);
    requestAnimationFrame(() => reportTriggerRef.current?.focus({ preventScroll: true }));
  }, []);

  const navigateTo = useCallback((href: string) => navigate(href), [navigate]);

  useEffect(() => {
    setEditing(false);
    setReporting(false);
    setCaptionExpanded(false);
    setNotesExpanded(false);
  }, [mealId]);

  useEffect(() => {
    if (!captionExpanded) return;
    // Keep the control the person just used above the fixed tab bar, not behind
    // it, after the caption grows.
    const timer = window.setTimeout(() => {
      captionToggleRef.current?.scrollIntoView({ block: 'center' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [captionExpanded]);

  useEffect(() => {
    // Centering keeps the editor's action row above the fixed tab bar; nearest
    // scrolled only far enough to hide Save and Delete behind it.
    if (editing) editorRef.current?.scrollIntoView({ block: 'center' });
  }, [editing]);

  useEffect(() => {
    if (!reporting) return;
    // The Radix menu restores focus to its trigger as it closes; wait for that
    // before moving the report form into view and focusing its field.
    const timer = window.setTimeout(() => {
      const section = reportRef.current;
      section?.scrollIntoView({ block: 'center' });
      section?.querySelector('textarea')?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [reporting]);

  useEffect(() => {
    if (!editing && !reporting) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (editing) editorApi.current?.requestClose();
      else closeReport();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, reporting, closeReport]);

  function changePlate(offset: -1 | 1) {
    if (!canBrowse || browsingPaused) return;
    const next = plates[plateIndex + offset];
    if (next) {
      // Keep a single history entry for the whole visit to the profile's plates.
      navigate(`/plate/${next.mealId}`, { replace: true, state: { profileHandle } });
    }
  }

  function startSwipe(event: TouchEvent<HTMLElement>) {
    const touch = event.touches[0];
    swipeStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function cancelSwipe() {
    swipeStart.current = null;
  }

  function finishSwipe(event: TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.touches.length > 0) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      changePlate(dx < 0 ? 1 : -1);
    }
  }

  function goBack() {
    if (editing) {
      editorApi.current?.requestBack();
      return;
    }
    navigate(-1);
  }

  function renderPage(content: ReactNode, actions?: ReactNode) {
    const pagerButton =
      'h-11 gap-1 px-2 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100';

    return (
      <div className="pb-8">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 lg:px-8">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 h-11"
            aria-label={profileHandle ? 'Back to profile' : undefined}
            onClick={goBack}
          >
            <ArrowLeft className="size-4" aria-hidden />
            {profileHandle ? 'Profile' : 'Back'}
          </Button>
          {actions}
        </div>

        {canBrowse ? (
          <nav
            aria-label="Browse profile plates"
            className="mx-4 mb-2 mt-1 flex items-center justify-between gap-1 border-y border-border/70 lg:mx-8"
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={pagerButton}
              aria-label="Newer plate"
              aria-disabled={browsingPaused || plateIndex === 0}
              onClick={() => changePlate(-1)}
            >
              <ChevronLeft className="size-4" aria-hidden />
              Newer
            </Button>
            <p className="text-center text-xs tabular-nums text-muted-foreground" role="status">
              Plate {plateIndex + 1} of {plates.length}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={pagerButton}
              aria-label="Older plate"
              aria-disabled={browsingPaused || plateIndex === plates.length - 1}
              onClick={() => changePlate(1)}
            >
              Older
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </nav>
        ) : null}

        {content}
      </div>
    );
  }

  if (mealQuery.isPending) {
    return renderPage(
      <div className="px-4 pt-2 lg:px-8" aria-busy="true" aria-label="Loading plate">
        <div className="skeleton aspect-[4/5] max-h-[min(24rem,44dvh)] w-full rounded-[1.85rem] md:aspect-[4/3] lg:aspect-[6/7] lg:max-h-none lg:w-[57%]" />
        <div className="skeleton mt-4 h-5 w-40 rounded-full" />
        <div className="skeleton mt-2 h-4 w-56 rounded-full" />
      </div>,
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

    return renderPage(
      <div className="px-4 pt-2 lg:mx-auto lg:max-w-[31rem]">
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
      </div>,
    );
  }

  const meal = mealQuery.data.meal;
  const mine = meal.userId === user?.userId;
  const author = meal.author;
  const slotLabel = MEAL_SLOT_LABELS[meal.slot];
  const longCaption = (meal.caption?.length ?? 0) > 140;
  const dishName = meal.analysis?.dishName;
  const analyzing = meal.analysisStatus === 'pending' || meal.analysisStatus === 'in_progress';
  const imageLoaded = loadedImage === meal.imageUrl;
  const swipeEnabled = canBrowse && !browsingPaused;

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

  const actions = (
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
          ref={editTriggerRef}
          variant="outline"
          size="sm"
          className="h-11"
          aria-expanded={editing}
          onClick={() => (editing ? editorApi.current?.requestClose() : setEditing(true))}
        >
          {editing ? <X className="size-4" /> : <Pencil className="size-4" />}
          {editing ? 'Close' : 'Edit plate'}
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button ref={reportTriggerRef} variant="ghost" size="icon" aria-label="More options">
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
  );

  return renderPage(
    <>
      <div className="lg:grid lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] lg:items-stretch lg:gap-10 lg:px-8">
        <article
          className={cn(
            'mx-4 mt-2 overflow-hidden rounded-[1.85rem] bg-neutral-900 shadow-lift ring-1 ring-black/5 lg:mx-0 lg:self-start',
            swipeEnabled && '[touch-action:pan-y_pinch-zoom]',
          )}
          onTouchStart={swipeEnabled ? startSwipe : undefined}
          onTouchEnd={swipeEnabled ? finishSwipe : undefined}
          onTouchCancel={swipeEnabled ? cancelSwipe : undefined}
        >
          <div
            className={cn(
              'relative aspect-[4/5] w-full md:aspect-[4/3] lg:aspect-[6/7] lg:max-h-none',
              longCaption
                ? 'max-h-[min(20rem,36dvh)] [@media(max-height:720px)]:max-h-[min(20rem,34dvh)]'
                : 'max-h-[min(24rem,44dvh)] [@media(max-height:720px)]:max-h-[min(24rem,34dvh)]',
            )}
          >
            {!meal.imageUrl || failedImage === meal.imageUrl ? (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent via-secondary to-muted">
                <div className="grid size-16 place-items-center rounded-full bg-card/70 text-primary shadow-soft">
                  <Utensils className="size-7" />
                </div>
              </div>
            ) : (
              <>
                <div
                  aria-hidden
                  className={cn(
                    'absolute inset-0 bg-gradient-to-br from-accent/60 via-secondary/40 to-muted/60 transition-opacity duration-500',
                    imageLoaded ? 'opacity-0' : 'animate-soft-pulse',
                  )}
                />
                <img
                  key={meal.imageUrl}
                  src={meal.imageUrl}
                  alt={
                    mine
                      ? `Your ${slotLabel.toLowerCase()} plate`
                      : `${author.displayName}’s ${slotLabel.toLowerCase()} plate`
                  }
                  className={cn(
                    'absolute inset-0 size-full object-cover transition-opacity duration-500',
                    imageLoaded ? 'opacity-100' : 'opacity-0',
                  )}
                  decoding="async"
                  fetchPriority="high"
                  ref={(node) => {
                    if (node?.complete && node.naturalWidth > 0) setLoadedImage(meal.imageUrl);
                  }}
                  onLoad={() => setLoadedImage(meal.imageUrl)}
                  onError={() => setFailedImage(meal.imageUrl)}
                />
              </>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

            <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="frosted">
                  <SlotIcon slot={meal.slot} className="size-3.5 text-white" />
                  {slotLabel}
                </Badge>
                {meal.audience === 'friends' ? (
                  <Badge variant="frosted">
                    <LockKeyhole className="size-3 text-white" />
                    {MEAL_AUDIENCE_LABELS.friends}
                  </Badge>
                ) : null}
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-black/60 px-2.5 py-1 text-[0.7rem] font-medium text-white/95 backdrop-blur-md">
                {formatTime(meal.createdAt)}
              </span>
            </div>
          </div>
        </article>

        <div className="lg:flex lg:min-w-0 lg:flex-col">
          <div className="lg:flex lg:flex-1 lg:flex-col lg:justify-center">
            <div className="mt-4 px-4 lg:mt-0 lg:px-0">
              <div className="flex items-center justify-between gap-3">
                <Link
                  to={`/u/${author.handle}`}
                  className="flex min-h-11 min-w-0 items-center gap-2 rounded-full py-1 transition active:scale-95"
                  aria-label={`Open ${author.displayName}’s profile`}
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
                    <span className="block truncate text-xs text-muted-foreground">
                      @{author.handle}
                    </span>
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
                <>
                  <h1
                    id="plate-caption-heading"
                    className={cn(
                      'mt-4 font-display text-pretty font-medium text-[1.45rem] leading-[1.28] tracking-[-0.01em] [overflow-wrap:anywhere] lg:text-[1.6rem]',
                      longCaption && !captionExpanded && 'line-clamp-3',
                    )}
                  >
                    {meal.caption}
                  </h1>
                  {longCaption ? (
                    <button
                      ref={captionToggleRef}
                      type="button"
                      aria-expanded={captionExpanded}
                      aria-controls="plate-caption-heading"
                      onClick={() => setCaptionExpanded((value) => !value)}
                      className="mt-1 inline-flex min-h-11 min-w-11 items-center px-1 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
                    >
                      {captionExpanded ? 'Show less' : 'More'}
                    </button>
                  ) : null}
                </>
              ) : (
                <h1 className="mt-4 font-display text-pretty font-medium text-[1.45rem] leading-[1.28] tracking-[-0.01em] [overflow-wrap:anywhere] lg:text-[1.6rem]">
                  {mine
                    ? `Your ${slotLabel.toLowerCase()}`
                    : `${author.displayName}’s ${slotLabel.toLowerCase()}`}
                </h1>
              )}
              <div aria-live="polite">
                {dishName || analyzing ? (
                  <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-muted-foreground">
                    <Sparkles
                      className={cn(
                        'mt-1 size-3.5 shrink-0 text-primary',
                        analyzing && 'animate-soft-pulse',
                      )}
                      aria-hidden
                    />
                    {dishName ? dishName : 'Reading the plate'}
                  </p>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{formatShortDate(meal.mealDate)}</p>
            </div>

            {meal.analysis ? (
              <PlateNotes key={meal.mealId} analysis={meal.analysis} onToggle={setNotesExpanded} />
            ) : null}

            {editing ? (
              <div ref={editorRef}>
                <ManagePlate
                  ref={editorApi}
                  meal={meal}
                  onClose={closeEditor}
                  onNavigate={navigateTo}
                  fromProfile={Boolean(profileHandle)}
                />
              </div>
            ) : null}

            {reporting ? (
              <div ref={reportRef}>
                <ReportPlate mealId={meal.mealId} onClose={closeReport} />
              </div>
            ) : null}
          </div>

          <PlateComments
            key={meal.mealId}
            mealId={meal.mealId}
            viewerId={user?.userId}
            ownerId={meal.userId}
            className={
              !editing && !reporting && !notesExpanded && meal.analysis ? 'mt-3' : undefined
            }
          />
        </div>
      </div>
    </>,
    actions,
  );
}
