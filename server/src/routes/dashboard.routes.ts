import { Router } from 'express';
import type { Db } from '../db';
import { asyncHandler, ok } from '../lib/http';
import { rangeQuerySchema, recentQuerySchema, singleDateQuerySchema } from '../validation';
import {
  getCashFlow,
  getDashboardSummary,
  getHistoricalBalance,
  getRecentTransactions
} from '../services/analytics.service';

export function dashboardRouter(db: Db): Router {
  const router = Router();

  router.get(
    '/summary',
    asyncHandler(async (req, res) => {
      const { startDate, endDate } = rangeQuerySchema.parse(req.query);
      ok(res, await getDashboardSummary(db, startDate, endDate));
    })
  );

  router.get(
    '/cash-flow',
    asyncHandler(async (req, res) => {
      const { startDate, endDate, granularity } = rangeQuerySchema.parse(req.query);
      ok(res, await getCashFlow(db, startDate, endDate, granularity));
    })
  );

  router.get(
    '/recent-transactions',
    asyncHandler(async (req, res) => {
      const { limit } = recentQuerySchema.parse(req.query);
      ok(res, await getRecentTransactions(db, limit));
    })
  );

  router.get(
    '/historical-balance',
    asyncHandler(async (req, res) => {
      const { date } = singleDateQuerySchema.parse(req.query);
      ok(res, await getHistoricalBalance(db, date));
    })
  );

  return router;
}
