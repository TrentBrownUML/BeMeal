import type { MealSlot } from '@bemeal/shared';

/** Base class for domain failures raised by the repository layer. */
export class RepositoryError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class MealNotFoundError extends RepositoryError {
  constructor(readonly mealId: string) {
    super('meal_not_found', `Meal ${mealId} was not found.`);
  }
}

export class FeedLockedError extends RepositoryError {
  constructor(readonly mealDate: string) {
    super('feed_locked', `No meal has been posted for ${mealDate} yet.`);
  }
}

export class SlotTakenError extends RepositoryError {
  constructor(
    readonly mealDate: string,
    readonly slot: MealSlot,
  ) {
    super('slot_taken', `A ${slot} meal already exists for ${mealDate}.`);
  }
}

export class ProfileNotFoundError extends RepositoryError {
  constructor(readonly handleOrId: string) {
    super('profile_not_found', `No profile was found for ${handleOrId}.`);
  }
}

export class HandleTakenError extends RepositoryError {
  constructor(readonly handle: string) {
    super('handle_taken', `The handle @${handle} is already taken.`);
  }
}

export class CannotFollowSelfError extends RepositoryError {
  constructor() {
    super('cannot_follow_self', 'You cannot follow yourself.');
  }
}

export class BlockedError extends RepositoryError {
  constructor() {
    super('blocked', 'This account is not available.');
  }
}
