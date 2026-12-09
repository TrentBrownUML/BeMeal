import { afterEach, describe, expect, it, vi } from 'vitest';
import { ddb } from '../lib/dynamo';
import { addLike, removeLike } from './index';

interface MockCommand {
  constructor: { name: string };
  input: {
    Key?: Record<string, string>;
    Item?: Record<string, unknown>;
    IndexName?: string;
    TransactItems?: Array<{
      Put?: { Item?: Record<string, unknown>; ConditionExpression?: string };
      Delete?: { Key?: Record<string, unknown>; ConditionExpression?: string };
      Update?: {
        Key?: Record<string, unknown>;
        UpdateExpression?: string;
        ExpressionAttributeValues?: Record<string, unknown>;
      };
    }>;
  };
}

const mealItem = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  pk: 'MEAL#meal-1',
  sk: 'META',
  __edb_e__: 'meal',
  __edb_v__: '1',
  mealId: 'meal-1',
  userId: 'user-1',
  mealDate: '2026-12-01',
  slot: 'lunch',
  imageKey: 'meals/user-1/2026-12-01/meal-1.jpg',
  createdAt: '2026-12-01T12:00:00.000Z',
  analysisStatus: 'complete',
  ...overrides,
});

const mockSend = (handler: (command: MockCommand) => unknown) =>
  vi
    .spyOn(ddb, 'send')
    .mockImplementation(async (command) => handler(command as unknown as MockCommand) as never);

const isTransaction = (command: unknown): boolean =>
  (command as MockCommand).constructor.name.includes('TransactWrite');

const transactionOf = (send: ReturnType<typeof mockSend>): MockCommand => {
  const command = send.mock.calls.find(([candidate]) => isTransaction(candidate))?.[0];
  if (!command) throw new Error('no transaction was sent');
  return command as unknown as MockCommand;
};

const numberValues = (update: { ExpressionAttributeValues?: Record<string, unknown> }): unknown[] =>
  Object.values(update.ExpressionAttributeValues ?? {});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('like repository', () => {
  it('likes with a conditional create and an atomic increment', async () => {
    let reads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      reads += 1;
      return { Item: mealItem({ likeCount: reads === 1 ? 0 : 1 }) };
    });

    const state = await addLike('user-2', 'meal-1');

    expect(state).toEqual({ mealId: 'meal-1', liked: true, likeCount: 1 });

    const items = transactionOf(send).input.TransactItems ?? [];
    expect(items).toHaveLength(2);
    expect(items[0]?.Put?.Item).toMatchObject({
      pk: 'MEAL#meal-1',
      sk: 'USER#user-2',
      mealId: 'meal-1',
      userId: 'user-2',
      mealDate: '2026-12-01',
    });
    expect(items[0]?.Put?.ConditionExpression).toContain('attribute_not_exists');
    expect(items[1]?.Update?.UpdateExpression).toContain('ADD');
    expect(numberValues(items[1]?.Update ?? {})).toContain(1);
  });

  it('notifies the plate owner when a new like is created', async () => {
    let reads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      reads += 1;
      return { Item: mealItem({ likeCount: reads === 1 ? 0 : 1 }) };
    });

    await addLike('user-2', 'meal-1');

    const notificationWrites = send.mock.calls
      .map(([command]) => command as unknown as MockCommand)
      .filter((command) => String(command.input.Item?.sk ?? '').startsWith('NOTIF#'));

    expect(notificationWrites).toHaveLength(1);
    expect(notificationWrites[0]?.input.Item).toMatchObject({
      pk: 'USER#user-1',
      type: 'like',
      actorId: 'user-2',
      mealId: 'meal-1',
      mealSlot: 'lunch',
    });
  });

  it('treats a second like as a no-op rather than a second increment', async () => {
    let reads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) {
        throw { CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }] };
      }
      reads += 1;
      return { Item: mealItem({ likeCount: reads === 1 ? 0 : 1 }) };
    });

    await expect(addLike('user-2', 'meal-1')).resolves.toEqual({
      mealId: 'meal-1',
      liked: true,
      likeCount: 1,
    });
    expect(send.mock.calls.filter(([c]) => isTransaction(c))).toHaveLength(1);
    expect(
      send.mock.calls.some(([c]) =>
        String((c as unknown as MockCommand).input.Item?.sk ?? '').startsWith('NOTIF#'),
      ),
    ).toBe(false);
  });

  it('unlikes with a conditional delete and an atomic decrement', async () => {
    let reads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) return {};
      reads += 1;
      return { Item: mealItem({ likeCount: reads === 1 ? 1 : 0 }) };
    });

    const state = await removeLike('user-2', 'meal-1');

    expect(state).toEqual({ mealId: 'meal-1', liked: false, likeCount: 0 });

    const items = transactionOf(send).input.TransactItems ?? [];
    expect(items).toHaveLength(2);
    expect(items[0]?.Delete?.Key).toMatchObject({ pk: 'MEAL#meal-1', sk: 'USER#user-2' });
    expect(items[0]?.Delete?.ConditionExpression).toContain('attribute_exists');
    expect(items[1]?.Update?.UpdateExpression).toMatch(/- :likeCount/);
    expect(numberValues(items[1]?.Update ?? {})).toContain(1);
  });

  it('does not decrement when the like was already gone', async () => {
    let reads = 0;
    const send = mockSend((command) => {
      if (isTransaction(command)) {
        throw { CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }] };
      }
      reads += 1;
      return { Item: mealItem({ likeCount: reads === 1 ? 1 : 0 }) };
    });

    await expect(removeLike('user-2', 'meal-1')).resolves.toEqual({
      mealId: 'meal-1',
      liked: false,
      likeCount: 0,
    });
    expect(transactionOf(send)).toBeDefined();
  });

  it('refuses to like a meal that does not exist', async () => {
    mockSend(() => ({}));

    await expect(addLike('user-2', 'missing')).rejects.toThrow('missing');
  });
});
