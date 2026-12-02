export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_AUDIENCES = ['public', 'friends'] as const;
export type MealAudience = (typeof MEAL_AUDIENCES)[number];

export const MEAL_AUDIENCE_LABELS: Record<MealAudience, string> = {
  public: 'Everyone',
  friends: 'Friends only',
};

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

export const DEFAULT_APP_TIMEZONE = 'America/New_York';

export const ANALYSIS_STATUSES = ['pending', 'in_progress', 'complete', 'failed'] as const;
export type AnalysisStatus = (typeof ANALYSIS_STATUSES)[number];

// S3 prefix for meal photos, CloudFront serves from this path
export const IMAGE_PREFIX = 'meals';
