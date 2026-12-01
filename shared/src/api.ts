import { z } from 'zod';

// Every non-2xx response uses this envelope
export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

export const healthResponseSchema = z.object({
  ok: z.boolean(),
  version: z.string(),
  time: z.string(),
});

export const meResponseSchema = z.object({
  userId: z.string(),
  email: z.string().nullable(),
});
