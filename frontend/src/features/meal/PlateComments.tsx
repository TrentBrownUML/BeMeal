import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Flag, MessageCircle, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { COMMENT_MAX_LENGTH, type Comment } from '@bemeal/shared';
import { FormAlert } from '@/components/FormAlert';
import { ProfileAvatar } from '@/components/ProfileHeader';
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
import { ApiError } from '@/lib/api';
import { cn, formatRelativeTime } from '@/lib/utils';
import { useCommentAction, useComments } from './useComments';

function CommentForm({
  label,
  submitLabel,
  pendingLabel,
  initialText = '',
  clearOnSubmit = false,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  label: string;
  submitLabel: string;
  pendingLabel: string;
  initialText?: string;
  clearOnSubmit?: boolean;
  pending: boolean;
  error?: Error | null;
  onSubmit: (text: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const input = useRef<HTMLTextAreaElement>(null);
  const edited = text.trim() !== initialText;
  const focusOnMount = Boolean(onCancel);

  useEffect(() => {
    if (focusOnMount) input.current?.focus();
  }, [focusOnMount]);

  return (
    <form
      className="space-y-2.5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!text.trim() || !edited || pending) return;
        try {
          await onSubmit(text.trim());
          if (clearOnSubmit) {
            setText('');
            if (document.activeElement === document.body)
              input.current?.focus({ preventScroll: true });
          }
        } catch {
          // The mutation supplies the inline error; keep the draft for a retry.
        }
      }}
    >
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        ref={input}
        id={id}
        rows={2}
        maxLength={COMMENT_MAX_LENGTH}
        value={text}
        readOnly={pending}
        onChange={(event) => setText(event.target.value)}
        aria-describedby={`${id}-length`}
        className="mt-1.5 min-h-20"
      />
      {error ? <FormAlert>{error.message}</FormAlert> : null}
      <div className="flex flex-wrap items-center gap-2">
        <span id={`${id}-length`} className="mr-auto text-xs tabular-nums text-muted-foreground">
          <span className="sr-only">Characters: </span>
          {text.length}/{COMMENT_MAX_LENGTH}
        </span>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button
          type="submit"
          size="sm"
          className="h-11"
          disabled={pending || !edited || !text.trim()}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function CommentComposer({ mealId }: { mealId: string }) {
  const post = useCommentAction(mealId);
  const { showToast } = useToast();

  return (
    <CommentForm
      label="Add a comment"
      submitLabel="Post comment"
      pendingLabel="Posting…"
      pending={post.isPending}
      error={post.error}
      clearOnSubmit
      onSubmit={async (text) => {
        await post.mutateAsync({ kind: 'post', text });
        showToast({ message: 'Comment posted', tone: 'success' });
      }}
    />
  );
}

type RowAction = 'edit' | 'delete' | 'report';

function CommentRow({
  comment,
  mealId,
  mine,
  plateOwner,
  focusThread,
}: {
  comment: Comment;
  mealId: string;
  mine: boolean;
  plateOwner: boolean;
  focusThread: () => void;
}) {
  const { showToast } = useToast();
  const action = useCommentAction(mealId);
  const [mode, setMode] = useState<RowAction | null>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const openedAction = useRef(false);
  const deletePrompt = useRef<HTMLParagraphElement>(null);
  const { author, commentId } = comment;

  useEffect(() => {
    if (mode === 'delete') deletePrompt.current?.focus();
  }, [mode]);

  function open(next: RowAction) {
    openedAction.current = true;
    action.reset();
    setMode(next);
  }

  function close() {
    setMode(null);
    requestAnimationFrame(() => menu.current?.focus());
  }

  return (
    <li className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-b border-border/60 py-4 last:border-b-0">
      <div className="col-span-2 -mt-1 flex items-center justify-between gap-2">
        <Link
          to={`/u/${author.handle}`}
          aria-label={mine ? 'Open your profile' : `Open ${author.displayName}’s profile`}
          className="group flex min-h-11 min-w-0 items-center gap-3 rounded-lg"
        >
          <span className="shrink-0" aria-hidden>
            <ProfileAvatar profile={author} size="sm" tone="default" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold [overflow-wrap:anywhere] group-hover:underline">
              {mine ? 'You' : author.displayName}
            </span>
            <span className="block text-xs text-muted-foreground">
              <time
                dateTime={comment.createdAt}
                title={new Date(comment.createdAt).toLocaleString()}
              >
                {formatRelativeTime(comment.createdAt)}
              </time>
              {comment.editedAt ? ' · Edited' : null}
            </span>
          </span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menu}
              type="button"
              variant="ghost"
              size="icon"
              className="-mr-2 shrink-0 text-muted-foreground"
              aria-label={
                mine ? 'Options for your comment' : `Options for ${author.displayName}’s comment`
              }
              disabled={action.isPending}
            >
              <MoreHorizontal className="size-5" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onCloseAutoFocus={(event) => {
              if (openedAction.current) event.preventDefault();
              openedAction.current = false;
            }}
          >
            {mine ? (
              <DropdownMenuItem onSelect={() => open('edit')}>
                <Pencil className="size-4" aria-hidden />
                Edit comment
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => open('report')}>
                <Flag className="size-4" aria-hidden />
                Report comment
              </DropdownMenuItem>
            )}
            {mine || plateOwner ? (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => open('delete')}
              >
                <Trash2 className="size-4" aria-hidden />
                Delete comment
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="col-start-2 min-w-0">
        {mode !== 'edit' ? (
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
            {comment.text}
          </p>
        ) : null}

        {mode === 'edit' || mode === 'report' ? (
          <div className="mt-3">
            <CommentForm
              key={mode}
              label={mode === 'edit' ? 'Edit comment' : 'Why are you reporting this comment?'}
              initialText={mode === 'edit' ? comment.text : ''}
              submitLabel={mode === 'edit' ? 'Save comment' : 'Send report'}
              pendingLabel={mode === 'edit' ? 'Saving…' : 'Sending…'}
              pending={action.isPending}
              error={action.error}
              onCancel={close}
              onSubmit={async (text) => {
                await action.mutateAsync(
                  mode === 'edit'
                    ? { kind: 'edit', commentId, text }
                    : { kind: 'report', commentId, reason: text },
                );
                close();
                showToast({
                  message: mode === 'edit' ? 'Comment updated' : 'Report sent',
                  tone: 'success',
                });
              }}
            />
          </div>
        ) : null}

        {mode === 'delete' ? (
          <div className="mt-3 space-y-2.5">
            <p ref={deletePrompt} tabIndex={-1} className="rounded-sm text-sm font-semibold">
              Delete this comment? It will be removed for everyone.
            </p>
            {action.error ? <FormAlert>{action.error.message}</FormAlert> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={action.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={action.isPending}
                onClick={() =>
                  action.mutate(
                    { kind: 'delete', commentId },
                    {
                      onSuccess: () => {
                        focusThread();
                        showToast({ message: 'Comment deleted', tone: 'info' });
                      },
                    },
                  )
                }
              >
                {action.isPending ? 'Deleting…' : 'Delete comment'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function PlateComments({
  mealId,
  viewerId,
  ownerId,
  className,
}: {
  mealId: string;
  viewerId: string | undefined;
  ownerId: string;
  className?: string;
}) {
  const { hash, key } = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const thread = useComments(mealId);

  useEffect(() => {
    if (hash !== '#comments') return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  const unavailable =
    thread.error instanceof ApiError && [401, 403, 404].includes(thread.error.status);
  const comments = thread.data?.pages.flatMap((page) => page.comments) ?? [];
  const canComment = thread.data?.pages[0]?.canComment ?? false;

  return (
    <section
      id="comments"
      aria-labelledby="comments-heading"
      className={cn('mx-4 mt-7 min-w-0 border-t border-border/70 pt-4 lg:mx-0', className)}
    >
      <h2
        ref={heading}
        id="comments-heading"
        tabIndex={-1}
        className="inline-flex scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] items-center gap-2 rounded-sm font-display text-xl"
      >
        <MessageCircle className="size-4 text-primary" aria-hidden />
        Comments
      </h2>
      {thread.isPending ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Loading comments…
        </p>
      ) : null}

      {thread.data && !unavailable ? (
        <>
          <div className="mt-3">
            {canComment ? (
              <CommentComposer mealId={mealId} />
            ) : (
              <p className="text-sm leading-relaxed text-muted-foreground">
                <Link
                  to="/upload"
                  className="font-semibold text-primary underline underline-offset-4"
                >
                  Share a plate today
                </Link>{' '}
                to join the conversation.
              </p>
            )}
          </div>
          {comments.length ? (
            <ul aria-label="Comments, newest first" className="mt-3 border-t border-border/60">
              {comments.map((comment) => (
                <CommentRow
                  key={comment.commentId}
                  comment={comment}
                  mealId={mealId}
                  mine={comment.author.userId === viewerId}
                  plateOwner={ownerId === viewerId}
                  focusThread={() => heading.current?.focus({ preventScroll: true })}
                />
              ))}
            </ul>
          ) : !thread.hasNextPage ? (
            <p className="mt-4 border-t border-border/60 pt-4 text-sm text-muted-foreground">
              No comments yet. {canComment ? 'Start the conversation.' : null}
            </p>
          ) : null}
          {thread.hasNextPage ? (
            <Button
              size="sm"
              variant="outline"
              className="mt-2 h-11"
              disabled={thread.isFetching}
              onClick={() => void thread.fetchNextPage()}
            >
              {thread.isFetchingNextPage ? 'Loading…' : 'Show older comments'}
            </Button>
          ) : null}
        </>
      ) : null}
      {thread.error ? (
        <div className="mt-3 space-y-2">
          <FormAlert>
            {unavailable
              ? 'Comments are no longer available for this plate.'
              : 'We couldn’t load comments.'}
          </FormAlert>
          {!thread.isFetchNextPageError || unavailable ? (
            <Button
              size="sm"
              variant="outline"
              disabled={thread.isFetching}
              onClick={() => void thread.refetch()}
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
