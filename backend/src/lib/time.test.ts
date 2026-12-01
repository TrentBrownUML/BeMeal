import { describe, expect, it } from 'vitest';
import { dateInTimezone } from './time';

describe('dateInTimezone', () => {
  it('uses the app timezone, not UTC', () => {
    // 03:30 UTC on Dec 1 is still Nov 30 in New York.
    const instant = new Date('2026-12-01T03:30:00.000Z');
    expect(dateInTimezone('America/New_York', instant)).toBe('2026-11-30');
    expect(dateInTimezone('UTC', instant)).toBe('2026-12-01');
  });
});
