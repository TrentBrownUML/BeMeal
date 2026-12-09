import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import type { Comment, Meal } from '@bemeal/shared';
import { Bemeal, CommentEntity } from '../entities';
import type { CommentRecord } from '../entities/comment';
import { isConditionalCheckFailure } from '../lib/conditional';
import { toProfileSummary } from '../lib/profile-view';
import type { BlockSets } from './block-repository';
import { MealNotFoundError } from './errors';
import { listProfiles } from './profile-repository';

const PAGE_SIZE = 20;

export function isCommentVisible(comment: CommentRecord, blocks: BlockSets): boolean {
  return !blocks.blockedByMe.has(comment.userId) && !blocks.blockingMe.has(comment.userId);
}

export async function listComments(mealId: string, blocks: BlockSets, before?: string) {
  const thread = CommentEntity.query.primary({ mealId });
  const page = before ? thread.lt({ commentId: before }) : thread;
  const { data } = await page.go({ limit: PAGE_SIZE + 1, order: 'desc', consistent: true });
  const rows = data.slice(0, PAGE_SIZE);
  const visible = rows.filter((comment) => isCommentVisible(comment, blocks));
  const authorIds = [...new Set(visible.map((comment) => comment.userId))];
  const profiles = await listProfiles(authorIds);
  const authors = new Map(
    await Promise.all(
      authorIds.map(async (userId) => {
        const profile = profiles.get(userId);
        return [
          userId,
          profile
            ? await toProfileSummary(profile)
            : {
                userId,
                handle: `user_${userId.slice(0, 8)}`,
                displayName: 'Table guest',
                avatarUrl: null,
              },
        ] as const;
      }),
    ),
  );

  const comments: Comment[] = visible.map((row) => ({
    commentId: row.commentId,
    author: authors.get(row.userId)!,
    text: row.text,
    createdAt: row.createdAt,
    editedAt: row.editedAt ?? null,
  }));
  return { comments, nextCursor: data.length > PAGE_SIZE ? rows.at(-1)!.commentId : null };
}

export async function getComment(mealId: string, commentId: string) {
  const { data } = await CommentEntity.get({ mealId, commentId }).go({ consistent: true });
  return data;
}

export async function createComment(meal: Meal, userId: string, text: string): Promise<string> {
  const now = new Date();
  const commentId = `${now.getTime()}_${randomUUID()}`;
  const result = await Bemeal.transaction
    .write(({ Meal, Comment }) => [
      Meal.check({ mealId: meal.mealId })
        .where(({ mealId, deleting, audience }, { exists, notExists, eq }) => {
          const sameAudience = eq(audience, meal.audience);
          const allowedAudience =
            meal.audience === 'public'
              ? `(${sameAudience} OR ${notExists(audience)})`
              : sameAudience;
          return `${exists(mealId)} AND ${notExists(deleting)} AND ${allowedAudience}`;
        })
        .commit(),
      Comment.create({
        mealId: meal.mealId,
        commentId,
        userId,
        text,
        createdAt: now.toISOString(),
      }).commit(),
    ])
    .go();

  if (result.canceled) {
    if (result.data[0]?.code === 'ConditionalCheckFailed') {
      throw new MealNotFoundError(meal.mealId);
    }
    throw new Error('Comment creation transaction was canceled.');
  }
  return commentId;
}

export async function editComment(comment: CommentRecord, text: string): Promise<boolean> {
  const { mealId, commentId } = comment;
  try {
    await CommentEntity.patch({ mealId, commentId })
      .set({ text, editedAt: new Date().toISOString() })
      .go();
    return true;
  } catch (error) {
    if (isConditionalCheckFailure(error)) return false;
    throw error;
  }
}

export async function deleteComment({ mealId, commentId }: CommentRecord): Promise<void> {
  await CommentEntity.delete({ mealId, commentId }).go();
}

/** The caller has already closed the thread, preventing new comments during cleanup. */
export async function deleteMealComments(mealId: string): Promise<void> {
  while (true) {
    const { data } = await CommentEntity.query
      .primary({ mealId })
      .go({ limit: 50, consistent: true });
    if (data.length === 0) return;

    let remaining = data.map(({ commentId }) => ({ mealId, commentId }));
    for (let attempt = 0; remaining.length > 0; attempt += 1) {
      if (attempt === 5) throw new Error('Could not finish deleting comments.');
      if (attempt > 0) await setTimeout(25 * 2 ** attempt);
      const { unprocessed } = await CommentEntity.delete(remaining).go();
      remaining = unprocessed;
    }
  }
}
