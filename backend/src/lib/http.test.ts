import { describe, expect, it } from 'vitest';
import { errorResponse, HttpError, json, parseJsonBody } from './http';
import { z } from 'zod';

describe('http helpers', () => {
  it('wraps successes in the standard envelope', () => {
    const response = json(200, { ok: true });
    expect(response.statusCode).toBe(200);
    expect(response.headers?.['content-type']).toBe('application/json');
    expect(JSON.parse(response.body ?? '{}')).toEqual({ ok: true });
  });

  it('wraps failures with a machine-readable code', () => {
    const response = errorResponse(403, 'feed_locked', 'Post a meal to unlock the feed.', 'req-1');
    expect(response.statusCode).toBe(403);
    expect(JSON.parse(response.body ?? '{}')).toEqual({
      error: {
        code: 'feed_locked',
        message: 'Post a meal to unlock the feed.',
        requestId: 'req-1',
      },
    });
  });

  it('rejects bodies that fail their schema', () => {
    const schema = z.object({ slot: z.enum(['breakfast', 'lunch', 'dinner']) });
    expect(() => parseJsonBody('{"slot":"brunch"}', schema)).toThrow(HttpError);
    expect(parseJsonBody('{"slot":"lunch"}', schema)).toEqual({ slot: 'lunch' });
  });
});
