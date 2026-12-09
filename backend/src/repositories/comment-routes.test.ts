import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../api';
import { ddb } from '../lib/dynamo';
import type { ApiEvent } from '../lib/types';

const mealId = 'meal-1';
const ownerId = 'owner-1';
const authorId = 'author-1';
const viewerId = 'viewer-1';
const commentId = '1796817600000_12345678-1234-4234-9234-123456789abc';
const threadPath = '/v1/meals/{mealId}/comments';
const commentPath = `${threadPath}/{commentId}`;

interface Command {
  constructor: { name: string };
  input: {
    Key?: { pk: string; sk: string };
    Item?: Record<string, unknown>;
    RequestItems?: Record<string, unknown[]>;
    ExpressionAttributeValues?: Record<string, string>;
    TransactItems?: { ConditionCheck?: { ConditionExpression: string }; Put?: { Item: unknown } }[];
  };
}

const meal = {
  pk: `MEAL#${mealId}`,
  sk: 'META',
  __edb_e__: 'meal',
  __edb_v__: '1',
  mealId,
  userId: ownerId,
  mealDate: '2026-12-09',
  slot: 'lunch',
  imageKey: 'meals/plate.jpg',
  createdAt: '2026-12-09T12:00:00.000Z',
  analysisStatus: 'complete',
};

const comment = {
  pk: `MEAL#${mealId}`,
  sk: `COMMENT#${commentId}`,
  __edb_e__: 'comment',
  __edb_v__: '1',
  mealId,
  commentId,
  userId: authorId,
  text: 'Looks delicious!',
  createdAt: '2026-12-09T13:00:00.000Z',
};

function mockDb({
  audience = 'public',
  unlocked = true,
  blocked = false,
  custom,
}: {
  audience?: string;
  unlocked?: boolean;
  blocked?: boolean;
  custom?: (command: Command) => unknown;
} = {}) {
  return vi.spyOn(ddb, 'send').mockImplementation(async (raw) => {
    const command = raw as unknown as Command;
    const { Key, ExpressionAttributeValues: values } = command.input;
    const response = custom?.(command);
    if (response !== undefined) return response as never;
    if (Key?.pk === meal.pk && Key.sk === meal.sk) return { Item: { ...meal, audience } } as never;
    if (Key?.pk === comment.pk && Key.sk === comment.sk) return { Item: comment } as never;
    if (Key?.sk.startsWith('DAY#') && unlocked) {
      return {
        Item: {
          ...Key,
          __edb_e__: 'day',
          __edb_v__: '1',
          userId: Key.pk.slice(5),
          mealDate: Key.sk.slice(4),
        },
      } as never;
    }
    if (command.constructor.name === 'BatchGetCommand') {
      return { Responses: {}, UnprocessedKeys: {} } as never;
    }
    if (command.constructor.name === 'QueryCommand') {
      if (values?.[':pk'] === meal.pk) return { Items: [comment] } as never;
      if (blocked && values?.[':pk'] === `USER#${viewerId}`) {
        return {
          Items: [
            {
              pk: `USER#${viewerId}`,
              sk: `BLOCKED_BY#${authorId}`,
              __edb_e__: 'block',
              __edb_v__: '1',
              ownerId: viewerId,
              targetId: authorId,
              kind: 'BLOCKED_BY',
            },
          ],
        } as never;
      }
      return { Items: [] } as never;
    }
    return {} as never;
  });
}

async function request(routeKey: string, userId: string, body?: unknown, cursor?: string) {
  const event = {
    routeKey,
    requestContext: { authorizer: { jwt: { claims: { sub: userId } } } },
    pathParameters: { mealId, commentId },
    body: body === undefined ? undefined : JSON.stringify(body),
    queryStringParameters: { cursor },
  } as unknown as ApiEvent;
  const result = await handler(event, {} as never, () => {});
  if (typeof result !== 'object' || !result) throw new Error('Expected a response object');
  return { status: result.statusCode, body: result.body ? JSON.parse(result.body) : undefined };
}

afterEach(() => vi.restoreAllMocks());

describe('meal comment routes', () => {
  it('reads a visible thread without granting permission to post before contributing', async () => {
    mockDb({ unlocked: false });
    const result = await request(`GET ${threadPath}`, viewerId);
    expect(result).toMatchObject({
      status: 200,
      body: {
        canComment: false,
        nextCursor: null,
        comments: [{ commentId, text: comment.text, author: { userId: authorId } }],
      },
    });
    expect(await request(`POST ${threadPath}`, viewerId, { text: 'Hello' })).toMatchObject({
      status: 403,
      body: { error: { code: 'feed_locked' } },
    });
  });

  it('returns the same not-found response for an invisible plate across operations', async () => {
    mockDb({ audience: 'friends' });
    for (const route of [
      `GET ${threadPath}`,
      `POST ${threadPath}`,
      `PATCH ${commentPath}`,
      `DELETE ${commentPath}`,
      `POST ${commentPath}/report`,
    ]) {
      expect(await request(route, viewerId)).toMatchObject({
        status: 404,
        body: { error: { code: 'meal_not_found' } },
      });
    }
  });

  it('hides comments and their direct report endpoint from blocked accounts', async () => {
    mockDb({ blocked: true });
    expect(await request(`GET ${threadPath}`, viewerId)).toMatchObject({
      status: 200,
      body: { comments: [] },
    });
    expect(await request(`POST ${commentPath}/report`, viewerId, { reason: 'spam' })).toMatchObject(
      {
        status: 404,
        body: { error: { code: 'comment_not_found' } },
      },
    );
  });

  it('bounds each page and queries the next one before the last returned comment', async () => {
    const comments = Array.from({ length: 21 }, (_, index) => {
      const id = `${1796817600020 - index}_${commentId.split('_')[1]}`;
      return { ...comment, commentId: id, sk: `COMMENT#${id}` };
    });
    const send = mockDb({
      custom: (command) =>
        command.input.ExpressionAttributeValues?.[':pk'] === meal.pk
          ? { Items: comments }
          : undefined,
    });
    const first = await request(`GET ${threadPath}`, ownerId);
    expect(first.body.comments).toHaveLength(20);
    expect(first.body.nextCursor).toBe(comments[19]!.commentId);
    await request(`GET ${threadPath}`, ownerId, undefined, first.body.nextCursor);
    const lastQuery = send.mock.calls
      .map(([command]) => command as unknown as Command)
      .findLast((command) => command.input.ExpressionAttributeValues?.[':pk'] === meal.pk);
    expect(Object.values(lastQuery?.input.ExpressionAttributeValues ?? {})).toContain(
      comments[19]!.sk,
    );
  });

  it('validates and trims new text, checks the plate in the write, and notifies its owner', async () => {
    const send = mockDb();
    expect((await request(`POST ${threadPath}`, authorId, { text: '  ' })).status).toBe(400);
    expect((await request(`POST ${threadPath}`, authorId, { text: 'a'.repeat(501) })).status).toBe(
      400,
    );
    const created = await request(`POST ${threadPath}`, authorId, { text: '  Nice lunch!  ' });
    expect(created.status).toBe(201);
    const commands = send.mock.calls.map(([command]) => command as unknown as Command);
    const transaction = commands.find((command) => command.input.TransactItems)?.input
      .TransactItems;
    expect(transaction?.[0]?.ConditionCheck?.ConditionExpression).toContain(
      'attribute_not_exists(#deleting)',
    );
    expect(transaction?.[1]?.Put?.Item).toMatchObject({
      mealId,
      userId: authorId,
      commentId: created.body.commentId,
      text: 'Nice lunch!',
    });
    expect(
      commands.find((command) => command.input.Item?.type === 'comment')?.input.Item,
    ).toMatchObject({
      userId: ownerId,
      actorId: authorId,
      mealId,
    });
  });

  it('lets authors edit and plate owners delete without the daily posting gate', async () => {
    mockDb({ unlocked: false });
    expect((await request(`PATCH ${commentPath}`, ownerId, { text: 'Nope' })).status).toBe(403);
    expect((await request(`DELETE ${commentPath}`, viewerId)).status).toBe(403);
    expect((await request(`PATCH ${commentPath}`, authorId, { text: 'Updated' })).status).toBe(204);
    expect((await request(`DELETE ${commentPath}`, ownerId)).status).toBe(204);
  });

  it('records the reported text and author for review', async () => {
    const send = mockDb();
    expect((await request(`POST ${commentPath}/report`, authorId, { reason: 'spam' })).status).toBe(
      403,
    );
    expect((await request(`POST ${commentPath}/report`, viewerId, { reason: 'spam' })).status).toBe(
      202,
    );
    const report = send.mock.calls
      .map(([command]) => command as unknown as Command)
      .find((command) => command.input.Item?.targetType === 'comment');
    expect(report?.input.Item).toMatchObject({
      reporterId: viewerId,
      targetId: commentId,
      commentText: comment.text,
      commentAuthorId: authorId,
      mealId,
      reason: 'spam',
    });
  });

  it('closes the thread before cleaning up comments and retries unprocessed deletes', async () => {
    const operations: string[] = [];
    let removed = false;
    let retried = false;
    mockDb({
      custom: (command) => {
        const {
          Key,
          ExpressionAttributeValues: values,
          RequestItems,
          TransactItems,
        } = command.input;
        if (Key?.sk === 'META' && command.constructor.name === 'UpdateCommand') {
          operations.push('close');
          return {};
        }
        if (Object.values(values ?? {}).includes('COMMENT#')) {
          operations.push('find comments');
          return { Items: removed ? [] : [comment] };
        }
        if (command.constructor.name === 'BatchWriteCommand') {
          expect(Object.values(RequestItems ?? {}).flat()).toEqual([
            { DeleteRequest: { Key: { pk: comment.pk, sk: comment.sk } } },
          ]);
          if (!retried) {
            operations.push('retry');
            retried = true;
            return { UnprocessedItems: RequestItems };
          }
          operations.push('delete comment');
          removed = true;
          return { UnprocessedItems: {} };
        }
        if (TransactItems) {
          operations.push('delete plate');
          return {};
        }
      },
    });
    expect((await request('DELETE /v1/meals/{mealId}', ownerId)).status).toBe(200);
    expect(operations).toEqual([
      'close',
      'find comments',
      'retry',
      'delete comment',
      'find comments',
      'delete plate',
    ]);
  });
});
