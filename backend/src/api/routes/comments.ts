import {
  commentIdSchema,
  reportCommentRequestSchema,
  writeCommentRequestSchema,
  type CommentsResponse,
} from '@bemeal/shared';
import { getAuthContext } from '../../lib/auth';
import { config } from '../../lib/config';
import { HttpError, json, parseJsonBody } from '../../lib/http';
import { dateInTimezone } from '../../lib/time';
import type { RouteHandler } from '../../lib/types';
import {
  MealNotFoundError,
  canViewMealForUser,
  createReport,
  getBlockSets,
  getMeal,
  isDayUnlocked,
  notify,
} from '../../repositories';
import {
  createComment,
  deleteComment,
  editComment,
  getComment,
  isCommentVisible,
  listComments,
} from '../../repositories/comment-repository';

const mealNotFound = () => new HttpError(404, 'meal_not_found', 'That plate is not available.');
const commentNotFound = () =>
  new HttpError(404, 'comment_not_found', 'That comment is not available.');

async function threadFor(event: Parameters<RouteHandler>[0]) {
  const { userId } = getAuthContext(event);
  const mealId = event.pathParameters?.mealId;
  if (!mealId) throw new HttpError(400, 'invalid_request', 'A meal id is required.');

  const [meal, blocks] = await Promise.all([getMeal(mealId), getBlockSets(userId)]);
  if (!meal || meal.deleting || !(await canViewMealForUser(userId, meal, blocks))) {
    throw mealNotFound();
  }
  return { userId, meal, blocks };
}

async function commentFor(event: Parameters<RouteHandler>[0]) {
  const thread = await threadFor(event);
  const id = commentIdSchema.safeParse(event.pathParameters?.commentId);
  if (!id.success) throw commentNotFound();
  const comment = await getComment(thread.meal.mealId, id.data);
  if (!comment || !isCommentVisible(comment, thread.blocks)) throw commentNotFound();
  return { ...thread, comment };
}

function mayPostComment(userId: string, ownerId: string): Promise<boolean> {
  if (userId === ownerId) return Promise.resolve(true);
  return isDayUnlocked(userId, dateInTimezone(config.appTimezone));
}

export const listCommentsRoute: RouteHandler = async (event) => {
  const { userId, meal, blocks } = await threadFor(event);
  const cursor = event.queryStringParameters?.cursor;
  if (cursor !== undefined && !commentIdSchema.safeParse(cursor).success) {
    throw new HttpError(400, 'invalid_request', 'Invalid comments cursor.');
  }
  const [page, canComment] = await Promise.all([
    listComments(meal.mealId, blocks, cursor),
    mayPostComment(userId, meal.userId),
  ]);
  const response: CommentsResponse = { ...page, canComment };
  return json(200, response);
};

export const createCommentRoute: RouteHandler = async (event) => {
  const { userId, meal } = await threadFor(event);
  if (!(await mayPostComment(userId, meal.userId))) {
    throw new HttpError(
      403,
      'feed_locked',
      'Share a plate today before commenting on someone else’s plate.',
    );
  }
  const { text } = parseJsonBody(event.body, writeCommentRequestSchema);
  let commentId: string;
  try {
    commentId = await createComment(meal, userId, text);
  } catch (error) {
    if (error instanceof MealNotFoundError) throw mealNotFound();
    throw error;
  }
  await notify({
    userId: meal.userId,
    actorId: userId,
    type: 'comment',
    mealId: meal.mealId,
    mealSlot: meal.slot,
  });
  return json(201, { commentId });
};

export const editCommentRoute: RouteHandler = async (event) => {
  const { userId, comment } = await commentFor(event);
  if (userId !== comment.userId) {
    throw new HttpError(403, 'forbidden', 'Only the comment author can edit it.');
  }
  const { text } = parseJsonBody(event.body, writeCommentRequestSchema);
  if (text !== comment.text && !(await editComment(comment, text))) throw commentNotFound();
  return { statusCode: 204 };
};

export const deleteCommentRoute: RouteHandler = async (event) => {
  const { userId, meal, comment } = await commentFor(event);
  if (userId !== comment.userId && userId !== meal.userId) {
    throw new HttpError(403, 'forbidden', 'Only the comment author or plate owner can delete it.');
  }
  await deleteComment(comment);
  return { statusCode: 204 };
};

export const reportCommentRoute: RouteHandler = async (event) => {
  const { userId, meal, comment } = await commentFor(event);
  if (userId === comment.userId) {
    throw new HttpError(403, 'forbidden', 'You cannot report your own comment.');
  }
  const { reason } = parseJsonBody(event.body, reportCommentRequestSchema);
  const report = await createReport({
    reporterId: userId,
    targetType: 'comment',
    targetId: comment.commentId,
    mealId: meal.mealId,
    commentText: comment.text,
    commentAuthorId: comment.userId,
    reason,
  });
  return json(202, report);
};
