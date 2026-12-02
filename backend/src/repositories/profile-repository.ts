import type { ProfileVisibility } from '@bemeal/shared';
import { Bemeal, HandleEntity, UserEntity } from '../entities';
import { isConditionalCheckFailure } from '../lib/conditional';
import { HandleTakenError, ProfileNotFoundError } from './errors';

export interface ProfileRecord {
  userId: string;
  email?: string;
  handle: string;
  displayName: string;
  bio: string | null;
  avatarKey: string | null;
  visibility: ProfileVisibility;
  followerCount: number;
  followingCount: number;
  postCount: number;
  createdAt: string;
}

export interface ProfilePatch {
  handle?: string;
  displayName?: string;
  bio?: string;
  visibility?: ProfileVisibility;
}

const HANDLE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomHandle(): string {
  let suffix = '';
  for (let index = 0; index < 8; index += 1) {
    suffix += HANDLE_ALPHABET[Math.floor(Math.random() * HANDLE_ALPHABET.length)];
  }
  return `user_${suffix}`;
}

function displayNameFromEmail(email?: string): string {
  const local = email?.split('@')[0]?.trim();
  return local ? local.slice(0, 40) : 'BeMealer';
}

/** Old UserEntity rows predate the profile fields; fill them with safe values. */
function toProfile(item: Record<string, unknown>): ProfileRecord {
  const userId = String(item.userId);
  return {
    userId,
    ...(typeof item.email === 'string' ? { email: item.email } : {}),
    handle: typeof item.handle === 'string' ? item.handle : `user_${userId.slice(0, 8)}`,
    displayName: typeof item.displayName === 'string' ? item.displayName : 'Table guest',
    bio: typeof item.bio === 'string' ? item.bio : null,
    avatarKey: typeof item.avatarKey === 'string' ? item.avatarKey : null,
    visibility: item.visibility === 'private' ? 'private' : 'public',
    followerCount: typeof item.followerCount === 'number' ? item.followerCount : 0,
    followingCount: typeof item.followingCount === 'number' ? item.followingCount : 0,
    postCount: typeof item.postCount === 'number' ? item.postCount : 0,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(),
  };
}

export async function getUserProfile(userId: string): Promise<ProfileRecord | null> {
  const { data } = await UserEntity.get({ userId }).go({ consistent: true });
  return data ? toProfile(data as unknown as Record<string, unknown>) : null;
}

export async function getRequiredUserProfile(userId: string): Promise<ProfileRecord> {
  const profile = await getUserProfile(userId);
  if (!profile) throw new ProfileNotFoundError(userId);
  return profile;
}

export async function getProfileByHandle(handle: string): Promise<ProfileRecord | null> {
  const normalized = handle.trim().toLowerCase();
  const { data } = await HandleEntity.get({ handle: normalized }).go({ consistent: true });
  if (!data) return null;
  return getUserProfile(data.userId);
}

export async function getRequiredProfileByHandle(handle: string): Promise<ProfileRecord> {
  const profile = await getProfileByHandle(handle);
  if (!profile) throw new ProfileNotFoundError(handle);
  return profile;
}

/**
 * Create the profile on first sight. The handle claim and the profile are written
 * in one transaction, so two concurrent requests cannot produce two profiles or
 * the same handle.
 */
export async function ensureProfile(userId: string, email?: string): Promise<ProfileRecord> {
  const existing = await getUserProfile(userId);
  if (existing) {
    if (email && existing.email !== email) {
      await UserEntity.update({ userId }).set({ email }).go();
    }
    return existing;
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const handle = randomHandle();
    try {
      await Bemeal.transaction
        .write(({ User, Handle }) => [
          Handle.create({ handle, userId }).commit(),
          User.create({
            userId,
            ...(email ? { email } : {}),
            handle,
            displayName: displayNameFromEmail(email),
            visibility: 'public',
            followerCount: 0,
            followingCount: 0,
            postCount: 0,
          }).commit(),
        ])
        .go();

      const created = await getUserProfile(userId);
      if (created) return created;
    } catch (error) {
      // Another request may have created the profile while this one ran.
      const raced = await getUserProfile(userId);
      if (raced) return raced;
      if (!isConditionalCheckFailure(error)) throw error;
    }
  }

  throw new Error('Could not allocate a profile handle.');
}

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<ProfileRecord> {
  const existing = await getRequiredUserProfile(userId);
  const nextHandle = patch.handle && patch.handle !== existing.handle ? patch.handle : undefined;

  if (nextHandle) {
    try {
      const result = await Bemeal.transaction
        .write(({ User, Handle }) => [
          Handle.create({ handle: nextHandle, userId }).commit(),
          User.update({ userId })
            .set({ handle: nextHandle, updatedAt: new Date().toISOString() })
            .commit(),
          ...(existing.handle ? [Handle.delete({ handle: existing.handle }).commit()] : []),
        ])
        .go();
      if (result.canceled) throw new HandleTakenError(nextHandle);
    } catch (error) {
      if (error instanceof HandleTakenError) throw error;
      if (isConditionalCheckFailure(error)) throw new HandleTakenError(nextHandle);
      throw error;
    }
  }

  const changes: Record<string, string> = {
    updatedAt: new Date().toISOString(),
  };
  if (patch.displayName !== undefined) changes.displayName = patch.displayName;
  if (patch.bio) changes.bio = patch.bio;
  if (patch.visibility !== undefined) changes.visibility = patch.visibility;

  const remove: Array<'bio'> = patch.bio === '' ? ['bio'] : [];
  const update = UserEntity.update({ userId }).set(changes as never);
  await (remove.length > 0 ? update.remove(remove) : update).go();

  return getRequiredUserProfile(userId);
}

export async function setAvatarKey(userId: string, avatarKey: string): Promise<ProfileRecord> {
  await UserEntity.update({ userId }).set({ avatarKey, updatedAt: new Date().toISOString() }).go();
  return getRequiredUserProfile(userId);
}

export async function listProfiles(userIds: string[]): Promise<Map<string, ProfileRecord>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map();

  const { data } = await UserEntity.get(unique.map((userId) => ({ userId }))).go();
  const profiles = new Map<string, ProfileRecord>();
  for (const item of data) {
    const profile = toProfile(item as unknown as Record<string, unknown>);
    profiles.set(profile.userId, profile);
  }
  return profiles;
}
