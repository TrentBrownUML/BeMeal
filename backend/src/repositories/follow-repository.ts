import type { FollowState } from '@bemeal/shared';
import { Bemeal, FollowEntity } from '../entities';
import { isConditionalCheckFailure } from '../lib/conditional';
import { isBlockedEitherWay } from './block-repository';
import { notify } from './notification-repository';
import { getUserProfile } from './profile-repository';
import { BlockedError, CannotFollowSelfError, ProfileNotFoundError } from './errors';

export interface FollowResult {
  followState: FollowState;
  followerCount: number;
}

async function edgesFor(ownerId: string) {
  const { data } = await FollowEntity.query.primary({ ownerId }).go({ pages: 'all' });
  return data;
}

export async function listFollowingIds(userId: string): Promise<Set<string>> {
  const edges = await edgesFor(userId);
  return new Set(edges.filter((edge) => edge.kind === 'FOLLOWING').map((edge) => edge.targetId));
}

export async function listFollowerIds(userId: string): Promise<string[]> {
  const edges = await edgesFor(userId);
  return edges.filter((edge) => edge.kind === 'FOLLOWER').map((edge) => edge.targetId);
}

export async function listRequestIds(userId: string): Promise<string[]> {
  const edges = await edgesFor(userId);
  return edges.filter((edge) => edge.kind === 'REQUEST').map((edge) => edge.targetId);
}

export async function getFollowState(viewerId: string, targetId: string): Promise<FollowState> {
  if (viewerId === targetId) return 'self';

  const following = await FollowEntity.get({
    ownerId: viewerId,
    kind: 'FOLLOWING',
    targetId,
  }).go({ consistent: true });
  if (following.data) return 'following';

  const requested = await FollowEntity.get({
    ownerId: targetId,
    kind: 'REQUEST',
    targetId: viewerId,
  }).go({ consistent: true });
  if (requested.data) return 'requested';

  return 'none';
}

/**
 * Follow now for a public account, ask for a private one. Both paths are
 * idempotent: a repeated tap returns the state that already holds.
 */
export async function followUser(viewerId: string, targetId: string): Promise<FollowResult> {
  if (viewerId === targetId) throw new CannotFollowSelfError();

  const target = await getUserProfile(targetId);
  if (!target) throw new ProfileNotFoundError(targetId);
  if (await isBlockedEitherWay(viewerId, targetId)) throw new BlockedError();

  const state = await getFollowState(viewerId, targetId);
  if (state === 'following') {
    return { followState: 'following', followerCount: target.followerCount };
  }
  if (state === 'requested' && target.visibility === 'private') {
    return { followState: 'requested', followerCount: target.followerCount };
  }

  if (target.visibility === 'private') {
    let created = false;
    try {
      await FollowEntity.create({
        ownerId: targetId,
        kind: 'REQUEST',
        targetId: viewerId,
      }).go();
      created = true;
    } catch (error) {
      if (!isConditionalCheckFailure(error)) throw error;
    }
    if (created) {
      await notify({ userId: targetId, actorId: viewerId, type: 'follow_request' });
    }
    return { followState: 'requested', followerCount: target.followerCount };
  }

  let followed = false;
  try {
    const result = await Bemeal.transaction
      .write(({ Follow, User }) => [
        Follow.create({
          ownerId: viewerId,
          kind: 'FOLLOWING',
          targetId,
        }).commit(),
        Follow.create({
          ownerId: targetId,
          kind: 'FOLLOWER',
          targetId: viewerId,
        }).commit(),
        // A request from when the account was private is no longer meaningful.
        Follow.delete({
          ownerId: targetId,
          kind: 'REQUEST',
          targetId: viewerId,
        }).commit(),
        User.update({ userId: viewerId }).add({ followingCount: 1 }).commit(),
        User.update({ userId: targetId }).add({ followerCount: 1 }).commit(),
      ])
      .go();
    followed = !result.canceled;
  } catch (error) {
    if (!isConditionalCheckFailure(error)) throw error;
  }

  if (followed) {
    await notify({ userId: targetId, actorId: viewerId, type: 'follow' });
  }

  const updated = await getUserProfile(targetId);
  return {
    followState: 'following',
    followerCount: updated?.followerCount ?? target.followerCount,
  };
}

export async function unfollowUser(viewerId: string, targetId: string): Promise<FollowResult> {
  if (viewerId === targetId) throw new CannotFollowSelfError();

  const state = await getFollowState(viewerId, targetId);
  const target = await getUserProfile(targetId);

  if (state === 'requested') {
    await FollowEntity.delete({
      ownerId: targetId,
      kind: 'REQUEST',
      targetId: viewerId,
    }).go();
    return { followState: 'none', followerCount: target?.followerCount ?? 0 };
  }

  if (state === 'following') {
    await Bemeal.transaction
      .write(({ Follow, User }) => [
        Follow.delete({ ownerId: viewerId, kind: 'FOLLOWING', targetId })
          .where(({ ownerId }, { exists }) => exists(ownerId))
          .commit(),
        Follow.delete({ ownerId: targetId, kind: 'FOLLOWER', targetId: viewerId })
          .where(({ ownerId }, { exists }) => exists(ownerId))
          .commit(),
        User.update({ userId: viewerId }).subtract({ followingCount: 1 }).commit(),
        User.update({ userId: targetId }).subtract({ followerCount: 1 }).commit(),
      ])
      .go();
  }

  const updated = await getUserProfile(targetId);
  return { followState: 'none', followerCount: updated?.followerCount ?? 0 };
}

export async function acceptFollowRequest(ownerId: string, requesterId: string): Promise<void> {
  try {
    await Bemeal.transaction
      .write(({ Follow, User }) => [
        Follow.delete({ ownerId, kind: 'REQUEST', targetId: requesterId })
          .where(({ ownerId: id }, { exists }) => exists(id))
          .commit(),
        Follow.create({ ownerId: requesterId, kind: 'FOLLOWING', targetId: ownerId }).commit(),
        Follow.create({ ownerId, kind: 'FOLLOWER', targetId: requesterId }).commit(),
        User.update({ userId: ownerId }).add({ followerCount: 1 }).commit(),
        User.update({ userId: requesterId }).add({ followingCount: 1 }).commit(),
      ])
      .go();
  } catch (error) {
    if (!isConditionalCheckFailure(error)) throw error;
  }
}

export async function declineFollowRequest(ownerId: string, requesterId: string): Promise<void> {
  await FollowEntity.delete({ ownerId, kind: 'REQUEST', targetId: requesterId }).go();
}

/** Remove follow edges in both directions; used when blocking. */
export async function removeFollowsBetween(userA: string, userB: string): Promise<void> {
  await Promise.all([
    unfollowUser(userA, userB).catch(() => undefined),
    unfollowUser(userB, userA).catch(() => undefined),
  ]);
}
