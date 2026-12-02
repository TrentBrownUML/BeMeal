import { afterEach, describe, expect, it, vi } from 'vitest';
import { ddb } from '../lib/dynamo';
import { acceptFollowRequest, followUser, getFollowState, unfollowUser } from './index';

interface MockCommand {
  constructor: { name: string };
  input: {
    Key?: Record<string, string>;
    Item?: Record<string, unknown>;
    ConditionExpression?: string;
    TransactItems?: Array<{
      Put?: { Item?: Record<string, unknown>; ConditionExpression?: string };
      Delete?: { Key?: Record<string, unknown>; ConditionExpression?: string };
      Update?: { Key?: Record<string, unknown>; UpdateExpression?: string };
    }>;
  };
}

const profileItem = (userId: string, overrides: Record<string, unknown> = {}) => ({
  pk: `USER#${userId}`,
  sk: 'PROFILE',
  __edb_e__: 'user',
  __edb_v__: '1',
  userId,
  handle: userId,
  displayName: userId,
  visibility: 'public',
  followerCount: 0,
  followingCount: 0,
  postCount: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

const isTransaction = (command: unknown): boolean =>
  (command as MockCommand).constructor.name.includes('TransactWrite');

const mockSend = (handler: (command: MockCommand) => unknown) =>
  vi
    .spyOn(ddb, 'send')
    .mockImplementation(async (command) => handler(command as unknown as MockCommand) as never);

const transactionOf = (send: ReturnType<typeof mockSend>): MockCommand => {
  const command = send.mock.calls.find(([candidate]) => isTransaction(candidate))?.[0];
  if (!command) throw new Error('no transaction was sent');
  return command as unknown as MockCommand;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('follow repository', () => {
  it('sends a request instead of following a private account', async () => {
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      const key = command.input.Key;
      if (key?.sk === 'PROFILE') return { Item: profileItem('target', { visibility: 'private' }) };
      return {};
    });

    await expect(followUser('viewer', 'target')).resolves.toMatchObject({
      followState: 'requested',
    });

    const put = send.mock.calls.find(
      ([command]) => (command as MockCommand).constructor.name === 'PutCommand',
    )?.[0] as unknown as MockCommand;
    expect(put.input.Item).toMatchObject({
      pk: 'USER#target',
      sk: 'REQUEST#viewer',
      kind: 'REQUEST',
    });
    expect(put.input.ConditionExpression).toContain('attribute_not_exists');
  });

  it('follows a public account with both edges and both counters', async () => {
    let profileReads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      const key = command.input.Key;
      if (key?.sk === 'PROFILE') {
        profileReads += 1;
        return { Item: profileItem('target', { followerCount: profileReads > 1 ? 1 : 0 }) };
      }
      return {};
    });

    await expect(followUser('viewer', 'target')).resolves.toEqual({
      followState: 'following',
      followerCount: 1,
    });

    const items = transactionOf(send).input.TransactItems ?? [];
    expect(items.map((item) => item.Put?.Item?.sk)).toEqual([
      'FOLLOWING#target',
      'FOLLOWER#viewer',
      undefined,
      undefined,
      undefined,
    ]);
    expect(items.map((item) => item.Delete?.Key?.sk)).toEqual([
      undefined,
      undefined,
      'REQUEST#viewer',
      undefined,
      undefined,
    ]);
    expect(items.map((item) => item.Update?.Key?.sk)).toEqual([
      undefined,
      undefined,
      undefined,
      'PROFILE',
      'PROFILE',
    ]);
  });

  it('reads following and requested states', async () => {
    mockSend((command) => {
      const key = command.input.Key;
      if (key?.sk === 'FOLLOWING#target') {
        return {
          Item: {
            pk: 'USER#viewer',
            sk: 'FOLLOWING#target',
            __edb_e__: 'follow',
            __edb_v__: '1',
            ownerId: 'viewer',
            targetId: 'target',
            kind: 'FOLLOWING',
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        };
      }
      return {};
    });
    await expect(getFollowState('viewer', 'target')).resolves.toBe('following');

    mockSend((command) => {
      const key = command.input.Key;
      if (key?.sk === 'REQUEST#viewer') {
        return {
          Item: {
            pk: 'USER#target',
            sk: 'REQUEST#viewer',
            __edb_e__: 'follow',
            __edb_v__: '1',
            ownerId: 'target',
            targetId: 'viewer',
            kind: 'REQUEST',
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        };
      }
      return {};
    });
    await expect(getFollowState('viewer', 'target')).resolves.toBe('requested');

    mockSend(() => ({}));
    await expect(getFollowState('viewer', 'target')).resolves.toBe('none');
  });

  it('accepts a request by moving it to both follow edges', async () => {
    const send = mockSend(() => ({}));

    await acceptFollowRequest('owner', 'requester');

    const items = transactionOf(send).input.TransactItems ?? [];
    expect(items[0]?.Delete?.Key).toMatchObject({
      pk: 'USER#owner',
      sk: 'REQUEST#requester',
    });
    expect(items[0]?.Delete?.ConditionExpression).toContain('attribute_exists');
    expect(items[1]?.Put?.Item).toMatchObject({
      pk: 'USER#requester',
      sk: 'FOLLOWING#owner',
    });
    expect(items[2]?.Put?.Item).toMatchObject({
      pk: 'USER#owner',
      sk: 'FOLLOWER#requester',
    });
  });

  it('unfollows with conditional deletes so a missing edge cannot decrement twice', async () => {
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      const key = command.input.Key;
      if (key?.sk === 'FOLLOWING#target') {
        return {
          Item: {
            pk: 'USER#viewer',
            sk: 'FOLLOWING#target',
            __edb_e__: 'follow',
            __edb_v__: '1',
            ownerId: 'viewer',
            targetId: 'target',
            kind: 'FOLLOWING',
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        };
      }
      if (key?.sk === 'PROFILE') return { Item: profileItem('target') };
      return {};
    });

    await unfollowUser('viewer', 'target');

    const items = transactionOf(send).input.TransactItems ?? [];
    expect(items[0]?.Delete?.ConditionExpression).toContain('attribute_exists');
    expect(items[1]?.Delete?.ConditionExpression).toContain('attribute_exists');
    expect(items[2]?.Update?.UpdateExpression).toContain('followingCount');
    expect(items[3]?.Update?.UpdateExpression).toContain('followerCount');
  });
});
