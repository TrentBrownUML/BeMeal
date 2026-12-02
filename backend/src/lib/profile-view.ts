import type { FollowState, ProfileSummary, UserProfile } from '@bemeal/shared';
import type { ProfileRecord } from '../repositories/profile-repository';
import { signedImageUrl } from './signed-url';

export async function toProfileSummary(profile: ProfileRecord): Promise<ProfileSummary> {
  return {
    userId: profile.userId,
    handle: profile.handle,
    displayName: profile.displayName,
    avatarUrl: await signedImageUrl(profile.avatarKey),
  };
}

export async function toUserProfile(
  profile: ProfileRecord,
  options: { isSelf: boolean; followState: FollowState },
): Promise<UserProfile> {
  return {
    userId: profile.userId,
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: await signedImageUrl(profile.avatarKey),
    visibility: profile.visibility,
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    postCount: profile.postCount,
    createdAt: profile.createdAt,
    isSelf: options.isSelf,
    followState: options.followState,
  };
}
