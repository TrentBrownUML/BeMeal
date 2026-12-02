import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Globe2,
  ImageIcon,
  LockKeyhole,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  MEAL_AUDIENCE_LABELS,
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  type CreateMealResponse,
  type MealAudience,
  type MealSlot,
} from '@bemeal/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/PageHeader';
import { SlotIcon } from '@/components/SlotIcon';
import { useAuth } from '@/features/auth/AuthProvider';
import { feedQueryKey, useFeed } from '@/features/feed/useFeed';
import { useMe } from '@/features/profile/useProfile';
import { api, ApiError } from '@/lib/api';
import { prepareMealPhoto } from '@/lib/image';
import { tapHaptic } from '@/lib/haptics';
import { putToPresignedUrl } from '@/lib/upload';
import { cn, formatShortDate, suggestMealSlot, todayIso } from '@/lib/utils';

type Stage = 'preparing' | 'creating' | 'uploading' | 'finishing';

const stageLabel: Record<Stage, string> = {
  preparing: 'Preparing photo…',
  creating: 'Setting the table…',
  uploading: 'Uploading photo…',
  finishing: 'Almost there…',
};

function postErrorMessage(error: unknown, slot: MealSlot): string {
  if (error instanceof ApiError) {
    if (error.code === 'slot_taken') {
      return `You already posted ${MEAL_SLOT_LABELS[slot].toLowerCase()} today. Pick another meal.`;
    }
    if (error.status === 401) return 'Your session expired. Please sign in again.';
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

export function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { getIdToken, user } = useAuth();
  const { showToast } = useToast();
  const feed = useFeed('friends');
  const me = useMe();

  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [slot, setSlot] = useState<MealSlot>(() => suggestMealSlot());
  const [audience, setAudience] = useState<MealAudience>('public');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<Stage>('preparing');
  const [progress, setProgress] = useState(0);
  const [pendingMeal, setPendingMeal] = useState<CreateMealResponse | null>(null);

  const taken = useMemo(() => {
    const slots = new Set<MealSlot>();
    const meals = feed.data?.meals ?? [];
    for (const meal of meals) {
      if (meal.userId === user?.userId) slots.add(meal.slot);
    }
    return slots;
  }, [feed.data, user?.userId]);

  const allTaken = taken.size === MEAL_SLOTS.length;

  // A private account cannot post publicly.
  useEffect(() => {
    if (me.data?.visibility === 'private') setAudience('friends');
  }, [me.data?.visibility]);

  // If the clock suggested a slot that is already posted, move to a free one.
  useEffect(() => {
    if (!taken.has(slot)) return;
    const next = MEAL_SLOTS.find((option) => !taken.has(option));
    if (next) setSlot(next);
  }, [slot, taken]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function resetComposer() {
    if (busy) return;
    setFile(null);
    setPreparedFile(null);
    setCaption('');
    setError(null);
    setProgress(0);
    setPendingMeal(null);
  }

  function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!next) return;

    if (!next.type.startsWith('image/')) {
      setError('Please choose a photo.');
      return;
    }

    if (allTaken) {
      setError('You have already posted all three meals today.');
      return;
    }

    tapHaptic(10);
    setError(null);
    setFile(next);
    setPreparedFile(null);
    setCaption('');
    setProgress(0);
    setPendingMeal(null);
    setStage('preparing');
  }

  async function handlePost() {
    if (!file || busy || allTaken) return;
    setBusy(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) throw new ApiError(401, 'unauthenticated', 'Your session expired.');

      setStage('preparing');
      const prepared = preparedFile ?? (await prepareMealPhoto(file));
      setPreparedFile(prepared);

      let created = pendingMeal;
      if (!created) {
        setStage('creating');
        created = await api.createMeal(token, {
          slot,
          audience,
          ...(caption.trim() ? { caption: caption.trim() } : {}),
        });
        setPendingMeal(created);
      }

      setStage('uploading');
      await putToPresignedUrl(created.uploadUrl, prepared, (percent) => {
        setProgress(percent);
      });

      setStage('finishing');
      await api.completeMeal(token, created.mealId, {});
      await queryClient.invalidateQueries({ queryKey: feedQueryKey });
      await queryClient.invalidateQueries({ queryKey: ['user'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });

      showToast({
        message: 'Your plate is on the table',
        description: `${MEAL_SLOT_LABELS[slot]} is posted. The day is unlocked.`,
        tone: 'success',
      });
      navigate('/', { replace: true });
    } catch (cause) {
      setError(postErrorMessage(cause, slot));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <PageHeader
      eyebrow={formatShortDate(todayIso())}
      title={file ? 'Looks delicious' : 'What’s on your plate?'}
      description={
        file
          ? 'Pick the meal, add a caption, and set it on the table.'
          : 'One photo per meal. Three plates a day. The table opens as soon as you share.'
      }
    />
  );

  return (
    <div className="animate-fade-in">
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFileSelected}
      />
      <input
        ref={libraryInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileSelected}
      />

      {!file ? (
        <>
          {header}

          {allTaken ? (
            <div className="px-5 pt-2">
              <div className="animate-fade-up rounded-[1.9rem] border border-border/60 bg-gradient-to-b from-emerald-500/10 to-card p-6 text-center shadow-soft">
                <div className="mx-auto grid size-20 place-items-center rounded-full bg-emerald-600/10 text-emerald-700">
                  <CheckCircle2 className="size-9" />
                </div>
                <h2 className="mt-5 text-balance font-display text-[1.7rem] leading-tight">
                  You’ve set the table
                </h2>
                <p className="mx-auto mt-2 max-w-[30ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                  Breakfast, lunch, and dinner are all posted. Come back tomorrow to do it again.
                </p>
                <Button asChild size="lg" className="mt-5 w-full">
                  <Link to="/">
                    <Sparkles className="size-4" />
                    See today’s table
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 px-4 pt-1">
              <button
                type="button"
                onClick={() => {
                  tapHaptic(10);
                  cameraInput.current?.click();
                }}
                className="group relative block w-full overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-b from-accent/80 via-card to-card px-6 pb-6 pt-7 text-center shadow-soft transition active:scale-[0.99]"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-primary/10"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute -bottom-12 -left-10 size-40 rounded-full bg-primary/5"
                />
                <span className="relative mx-auto grid size-20 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_18px_36px_-18px_var(--primary)] transition-transform group-active:scale-95">
                  <Camera className="size-8" strokeWidth={2} />
                </span>
                <span className="relative mt-4 block font-display text-[1.65rem] leading-tight tracking-tight">
                  Snap your plate
                </span>
                <span className="relative mx-auto mt-1 block max-w-[26ch] text-sm leading-relaxed text-muted-foreground">
                  Open the camera and take one quick photo.
                </span>
              </button>

              <Button
                variant="ghost"
                size="lg"
                className="w-full text-muted-foreground"
                onClick={() => {
                  tapHaptic(8);
                  libraryInput.current?.click();
                }}
              >
                <ImageIcon className="size-4" />
                Choose from library
              </Button>

              {error ? (
                <p className="flex items-start gap-2 rounded-xl bg-destructive/8 px-3 py-2.5 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              ) : null}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="px-4 pt-3">
            <div className="relative overflow-hidden rounded-[2rem] bg-neutral-900 shadow-lift">
              <img
                src={previewUrl ?? undefined}
                alt="Selected meal"
                className="h-[34dvh] min-h-52 max-h-[26rem] w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-transparent" />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
                <button
                  type="button"
                  aria-label="Choose a different photo"
                  disabled={busy}
                  onClick={resetComposer}
                  className="grid size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md transition active:scale-95 disabled:opacity-50"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => cameraInput.current?.click()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/35 px-3.5 text-xs font-semibold text-white backdrop-blur-md transition active:scale-95 disabled:opacity-50"
                >
                  <RotateCcw className="size-3.5" />
                  Retake
                </button>
              </div>
            </div>

            <div className="relative z-10 -mt-8 rounded-[1.75rem] border border-border/70 bg-card p-4 shadow-lift">
              <Label>Which meal?</Label>

              <div className="mt-2 grid grid-cols-3 gap-2">
                {MEAL_SLOTS.map((option) => {
                  const isTaken = taken.has(option);
                  const selected = slot === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={isTaken || busy || pendingMeal !== null}
                      onClick={() => {
                        tapHaptic(6);
                        setSlot(option);
                      }}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[0.78rem] font-semibold transition active:scale-[0.97] disabled:opacity-60',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border/70 bg-background/60 text-foreground',
                        isTaken && 'border-dashed bg-muted/60 text-muted-foreground',
                      )}
                    >
                      <SlotIcon slot={option} className="size-[1.15rem]" />
                      {MEAL_SLOT_LABELS[option]}
                      <span
                        className={cn(
                          'text-[0.58rem] font-medium uppercase tracking-wide',
                          selected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                        )}
                      >
                        {isTaken ? 'Posted' : selected ? 'Selected' : '\u00A0'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <Label>Who can see this?</Label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    { value: 'public' as const, icon: Globe2 },
                    { value: 'friends' as const, icon: LockKeyhole },
                  ].map((option) => {
                    const Icon = option.icon;
                    const selected = audience === option.value;
                    const disabled =
                      busy ||
                      pendingMeal !== null ||
                      (me.data?.visibility === 'private' && option.value === 'public');
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          tapHaptic(6);
                          setAudience(option.value);
                        }}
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
                {me.data?.visibility === 'private' ? (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Your account is private, so plates stay friends-only.
                  </p>
                ) : null}
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="caption">Caption</Label>
                  <span className="text-[0.68rem] tabular-nums text-muted-foreground">
                    {caption.length}/280
                  </span>
                </div>
                <Textarea
                  id="caption"
                  rows={2}
                  maxLength={280}
                  placeholder="What’s on the plate?"
                  value={caption}
                  disabled={busy || pendingMeal !== null}
                  onChange={(event) => setCaption(event.target.value)}
                  className="mt-2"
                />
                {pendingMeal ? (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Your plate is reserved. Tap post again to finish the upload.
                  </p>
                ) : null}
              </div>

              {error ? (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/8 px-3 py-2.5 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              ) : null}

              <Button
                size="lg"
                className="mt-4 w-full"
                disabled={busy || allTaken}
                onClick={() => void handlePost()}
              >
                {busy ? (
                  <>
                    <Spinner />
                    {stage === 'uploading' ? `Uploading ${progress}%` : stageLabel[stage]}
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    Post {MEAL_SLOT_LABELS[slot].toLowerCase()}
                  </>
                )}
              </Button>

              {busy ? (
                <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${stage === 'uploading' ? Math.max(6, progress) : 12}%` }}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
