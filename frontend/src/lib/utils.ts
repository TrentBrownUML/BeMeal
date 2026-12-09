import type { MealSlot } from '@bemeal/shared';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { env } from './env';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** "2026-12-02" -> "Wednesday, December 2". Parsed at noon to avoid TZ drift. */
export function formatFeedDate(date: string): string {
  const value = new Date(`${date}T12:00:00`);
  if (Number.isNaN(value.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(value);
}

/** "2026-12-02" -> "Wed, Dec 2". */
export function formatShortDate(date: string): string {
  const value = new Date(`${date}T12:00:00`);
  if (Number.isNaN(value.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(value);
}

/** Today's date in the app's shared timezone, as YYYY-MM-DD. */
export function todayIso(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: env.appTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatTime(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: env.appTimezone,
  }).format(value);
}

/** Compact age for inbox rows: "Just now", "7m", "3h", "2d", then a date. */
export function formatRelativeTime(iso: string): string {
  const value = new Date(iso);
  const then = value.getTime();
  if (Number.isNaN(then)) return '';

  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 45) return 'Just now';
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)}d`;

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: env.appTimezone,
  }).format(value);
}

export function initialsFromName(name: string | null | undefined): string {
  const source = name?.trim();
  if (!source) return '?';
  return source.slice(0, 1).toUpperCase();
}

/** Best-guess meal slot from the clock on the user's phone. */
export function suggestMealSlot(date = new Date()): MealSlot {
  const hour = date.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  return 'dinner';
}
