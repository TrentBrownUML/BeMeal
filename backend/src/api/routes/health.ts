import { json } from '../../lib/http';
import type { RouteHandler } from '../../lib/types';

export const health: RouteHandler = async () =>
  json(200, {
    ok: true,
    version: '0.1.0',
    time: new Date().toISOString(),
  });
