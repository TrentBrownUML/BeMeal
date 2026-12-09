import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { MealAudience } from '@bemeal/shared';
import { Bemeal, DayEntity, DaySlotEntity, UserEntity } from '../entities';
import { config } from '../lib/config';
import { ddb } from '../lib/dynamo';
import { mealImageKey } from '../lib/images';
import { dateInTimezone } from '../lib/time';
import { followUser, getFollowState } from '../repositories/follow-repository';
import { plates, profiles } from './fixtures';

type DemoProfile = (typeof profiles)[number];
type DemoPlate = Omit<(typeof plates)[number], 'caption'> & { caption: string };
type UploadPhoto = (assetKey: string, destinationKey: string) => Promise<void>;

const viewerFollowing = profiles.filter((_, index) => index % 3 !== 2);
const viewerFollowers = profiles.filter((_, index) => index % 3 === 0);
const botFollows = profiles.flatMap(({ userId }, index) =>
  [1, 3, 6, 11].map((offset) => ({
    from: userId,
    to: profiles[(index + offset) % profiles.length]!.userId,
  })),
);

async function ensureProfile(profile: Omit<DemoProfile, 'avatarKey'> & { avatarKey?: string }) {
  const { userId, handle } = profile;
  const { data } = await UserEntity.get({ userId }).go({ consistent: true });
  if (data) return;

  const result = await Bemeal.transaction
    .write(({ User, Handle }) => [
      User.create(profile).commit(),
      Handle.create({ handle, userId }).commit(),
    ])
    .go();
  if (result.canceled) throw new Error(`Could not reserve demo profile @${handle}`);
}

async function seedConnections(viewerId: string) {
  const key = { pk: `DEMO#${viewerId}`, sk: 'CONNECTIONS' };
  const { Item } = await ddb.send(
    new GetCommand({ TableName: config.tableName, Key: key, ConsistentRead: true }),
  );
  if (Item) return;

  const follows = [
    ...botFollows,
    ...viewerFollowing.map(({ userId }) => ({ from: viewerId, to: userId })),
    ...viewerFollowers.map(({ userId }) => ({ from: userId, to: viewerId })),
  ];
  // Each follow transaction updates two shared profile counters; write them in order.
  for (const { from, to } of follows) {
    await followUser(from, to);
    if ((await getFollowState(from, to)) !== 'following') {
      throw new Error(`Could not seed follow from ${from} to ${to}`);
    }
  }
  await ddb.send(new PutCommand({ TableName: config.tableName, Item: key }));
}

type SeedPlate = {
  userId: string;
  mealDate: string;
  plate: DemoPlate;
  audience: MealAudience;
  likedBy: string[];
  createdAt: string;
  viewer?: { uploadPhoto: UploadPhoto };
};

async function seedPlate({
  userId,
  mealDate,
  plate,
  audience,
  likedBy,
  createdAt,
  viewer,
}: SeedPlate) {
  const { slot, caption, analysis } = plate;
  const { data: existing } = await DaySlotEntity.get({ userId, mealDate, slot }).go({
    consistent: true,
  });
  if (existing) return;

  const mealId = `${viewer ? 'demo-host' : userId}-${mealDate}-${slot}`;
  const imageKey = viewer ? mealImageKey(userId, mealDate, mealId) : plate.imageKey;
  // The image worker ignores the viewer image event: the meal is either absent or already analyzed.
  if (viewer) await viewer.uploadPhoto(plate.imageKey, imageKey);

  const result = await Bemeal.transaction
    .write(({ Meal, Day, DaySlot, User, Like, Notification }) => [
      Meal.create({
        mealId,
        userId,
        mealDate,
        slot,
        imageKey,
        caption,
        createdAt,
        audience,
        analysis,
        analysisStatus: 'complete',
        analyzedAt: createdAt,
        likeCount: likedBy.length,
      }).commit(),
      Day.put({ userId, mealDate, unlockedAt: createdAt }).commit(),
      DaySlot.create({ userId, mealDate, slot, mealId, createdAt }).commit(),
      User.patch({ userId }).add({ postCount: 1 }).commit(),
      ...likedBy.map((actorId) =>
        Like.create({ mealId, userId: actorId, mealDate, createdAt }).commit(),
      ),
      ...(viewer
        ? likedBy.map((actorId) =>
            Notification.create({
              userId,
              actorId,
              notificationId: `${mealId}-${actorId}`,
              type: 'like',
              mealId,
              mealSlot: slot,
              createdAt,
            }).commit(),
          )
        : []),
    ])
    .go();

  if (result.canceled) {
    // The demo viewer may have filled the slot from the app while the stack was updating.
    const { data } = await DaySlotEntity.get({ userId, mealDate, slot }).go({ consistent: true });
    if (!data) throw new Error(`Could not seed ${mealId}`);
  }
}

function plateTime(mealDate: string, slot: DemoPlate['slot'], index: number, now: Date): string {
  const offset =
    new Intl.DateTimeFormat('en', {
      timeZone: config.appTimezone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(new Date(`${mealDate}T12:00:00Z`))
      .find(({ type }) => type === 'timeZoneName')
      ?.value.slice(3) || '+00:00';
  const hour = { breakfast: '08', lunch: '12', dinner: '19' }[slot];
  const minute = String((index * 13) % 60).padStart(2, '0');
  return new Date(
    Math.min(now.getTime(), Date.parse(`${mealDate}T${hour}:${minute}:00${offset}`)),
  ).toISOString();
}

export async function seedDemo(viewerId: string, uploadPhoto: UploadPhoto) {
  const now = new Date();
  const today = dateInTimezone(config.appTimezone, now);
  await Promise.all([
    ...profiles.map(ensureProfile),
    ensureProfile({
      userId: viewerId,
      handle: 'demo_host',
      displayName: 'Demo Table',
      bio: 'A seat at the BeMeal demo table.',
    }),
  ]);
  await seedConnections(viewerId);

  const dayInMs = 86_400_000;
  const todayAsUtc = Date.parse(today);
  for (const daysAgo of [3, 2, 1, 0]) {
    const day = todayAsUtc - daysAgo * dayInMs;
    const mealDate = new Date(day).toISOString().slice(0, 10);
    const firstAuthor = ((day / dayInMs) * 5) % profiles.length;
    await Promise.all(
      plates.map((plate, index) => {
        const authorIndex = (firstAuthor + index) % profiles.length;
        const { userId } = profiles[authorIndex]!;
        const audience = authorIndex % 4 === 0 ? 'friends' : 'public';
        const candidates =
          audience === 'friends'
            ? botFollows.filter(({ to }) => to === userId).map(({ from }) => from)
            : profiles
                .filter((profile) => profile.userId !== userId)
                .map((profile) => profile.userId);
        const start = authorIndex % candidates.length;
        const likedBy = [...candidates.slice(start), ...candidates.slice(0, start)].slice(
          0,
          (index * 7 + 3) % 13,
        );
        if (daysAgo === 0 && authorIndex % 4 === 1) {
          likedBy.push(viewerId);
        }
        return seedPlate({
          userId,
          mealDate,
          plate,
          audience,
          likedBy,
          createdAt: plateTime(mealDate, plate.slot, index, now),
        });
      }),
    );
  }

  // Leave the viewer's plate alone if they already unlocked the feed themselves.
  const { data: unlock } = await DayEntity.get({ userId: viewerId, mealDate: today }).go({
    consistent: true,
  });
  if (!unlock) {
    await seedPlate({
      userId: viewerId,
      mealDate: today,
      plate: {
        ...plates[11]!,
        slot: 'lunch',
        caption: 'Bulgogi leftovers for lunch. The kimchi did all the heavy lifting.',
      },
      audience: 'public',
      likedBy: viewerFollowers.slice(0, 4).map(({ userId }) => userId),
      createdAt: plateTime(today, 'lunch', 0, now),
      viewer: { uploadPhoto },
    });
  }
  console.info('demo_seed_complete', { today, profiles: profiles.length });
}
