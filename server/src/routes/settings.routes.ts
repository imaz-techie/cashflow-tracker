import { Router } from 'express';
import type { Db } from '../db';
import { asyncHandler, ok } from '../lib/http';
import { settingsInputSchema } from '../validation';
import { getSettings, updateSettings } from '../services/settings.service';

export function settingsRouter(db: Db): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      ok(res, await getSettings(db));
    })
  );

  router.put(
    '/',
    asyncHandler(async (req, res) => {
      const input = settingsInputSchema.parse(req.body);
      ok(res, await updateSettings(db, input));
    })
  );

  return router;
}
