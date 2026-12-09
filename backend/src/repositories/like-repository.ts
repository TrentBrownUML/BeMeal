import { Bemeal, LikeEntity } from '../entities';
import { getMeal, getRequiredMeal } from './meal-repository';
import { notify } from './notification-repository';

/**
 * Positive-only signals. There is deliberately no remove/dislike counterpart:
 * liking is the only vote, and it is idempotent.
 */
export interface LikeState {
  mealId: string;
  liked: boolean;
  likeCount: number;
}

const likeCountFor = async (mealId: string, fallback: number): Promise<number> => {
  const meal = await getMeal(mealId);
  return meal?.likeCount ?? fallback;
};

/**
 * Like a plate. The conditional create means a repeated tap is a no-op rather
 * than a second increment; the counter and the like item move together.
 */
export async function addLike(userId: string, mealId: string): Promise<LikeState> {
  const meal = await getRequiredMeal(mealId);

  const result = await Bemeal.transaction
    .write(({ Like, Meal }) => [
      Like.create({ mealId, userId, mealDate: meal.mealDate }).commit(),
      Meal.update({ mealId }).add({ likeCount: 1 }).commit(),
    ])
    .go();

  // A canceled write means the like already existed, which is the state asked
  // for. The create condition is the only one in the transaction. Only a real
  // new like notifies the owner, so a double tap does not ring the bell twice.
  if (!result.canceled) {
    await notify({
      userId: meal.userId,
      actorId: userId,
      type: 'like',
      mealId,
      mealSlot: meal.slot,
    });
  }

  return {
    mealId,
    liked: true,
    likeCount: await likeCountFor(mealId, (meal.likeCount ?? 0) + 1),
  };
}

/** Liked state for plates that may span several days (profile grids). */
export async function likedMealIdsFor(userId: string, mealIds: string[]): Promise<Set<string>> {
  if (mealIds.length === 0) return new Set();
  const { data } = await LikeEntity.get(mealIds.map((mealId) => ({ mealId, userId }))).go();
  return new Set(data.map((like) => like.mealId));
}

/**
 * Take a like back. Conditional delete keeps a repeated tap from decrementing
 * twice, and guarantees the counter never moves for a like that was not there.
 */
export async function removeLike(userId: string, mealId: string): Promise<LikeState> {
  await getRequiredMeal(mealId);

  await Bemeal.transaction
    .write(({ Like, Meal }) => [
      Like.delete({ mealId, userId })
        .where(({ mealId }, { exists }) => exists(mealId))
        .commit(),
      Meal.update({ mealId }).subtract({ likeCount: 1 }).commit(),
    ])
    .go();

  return { mealId, liked: false, likeCount: await likeCountFor(mealId, 0) };
}
