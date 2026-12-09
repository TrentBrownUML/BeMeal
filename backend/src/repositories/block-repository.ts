import { Bemeal, BlockEntity } from '../entities';
import { isConditionalCheckFailure } from '../lib/conditional';

export interface BlockSets {
  blockedByMe: Set<string>;
  blockingMe: Set<string>;
}

/** One query on the viewer's partition yields both directions. */
export async function getBlockSets(userId: string): Promise<BlockSets> {
  const { data } = await BlockEntity.query.primary({ ownerId: userId }).go({
    pages: 'all',
    consistent: true,
  });
  return {
    blockedByMe: new Set(data.filter((edge) => edge.kind === 'BLOCK').map((edge) => edge.targetId)),
    blockingMe: new Set(
      data.filter((edge) => edge.kind === 'BLOCKED_BY').map((edge) => edge.targetId),
    ),
  };
}

export async function isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
  const [aBlockedB, bBlockedA] = await Promise.all([
    BlockEntity.get({ ownerId: userA, kind: 'BLOCK', targetId: userB }).go({
      consistent: true,
    }),
    BlockEntity.get({ ownerId: userB, kind: 'BLOCK', targetId: userA }).go({
      consistent: true,
    }),
  ]);
  return Boolean(aBlockedB.data || bBlockedA.data);
}

export async function blockUser(blockerId: string, targetId: string): Promise<void> {
  try {
    await Bemeal.transaction
      .write(({ Block }) => [
        Block.create({ ownerId: blockerId, kind: 'BLOCK', targetId }).commit(),
        Block.create({ ownerId: targetId, kind: 'BLOCKED_BY', targetId: blockerId }).commit(),
      ])
      .go();
  } catch (error) {
    if (!isConditionalCheckFailure(error)) throw error;
  }
}

export async function unblockUser(blockerId: string, targetId: string): Promise<void> {
  await Bemeal.transaction
    .write(({ Block }) => [
      Block.delete({ ownerId: blockerId, kind: 'BLOCK', targetId }).commit(),
      Block.delete({ ownerId: targetId, kind: 'BLOCKED_BY', targetId: blockerId }).commit(),
    ])
    .go();
}

export async function listBlockedIds(userId: string): Promise<string[]> {
  const { data } = await BlockEntity.query.primary({ ownerId: userId }).go({ pages: 'all' });
  return data.filter((edge) => edge.kind === 'BLOCK').map((edge) => edge.targetId);
}
