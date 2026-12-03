import { Router } from 'express';
import type { Db } from '../db';
import { asyncHandler, ok } from '../lib/http';
import {
  exportQuerySchema,
  rangeQuerySchema
} from '../validation';
import {
  getBalanceTrend,
  getDailyBalanceRows,
  getExpenseDistribution,
  getMonthlySummary
} from '../services/analytics.service';
import { generateReport } from '../services/export.service';

export function reportsRouter(db: Db): Router {
  const router = Router();

  router.get(
    '/monthly-summary',
    asyncHandler(async (req, res) => {
      const { startDate, endDate } = rangeQuerySchema.parse(req.query);
      ok(res, await getMonthlySummary(db, startDate, endDate));
    })
  );

  router.get(
    '/expense-distribution',
    asyncHandler(async (req, res) => {
      const { startDate, endDate } = rangeQuerySchema.parse(req.query);
      ok(res, await getExpenseDistribution(db, startDate, endDate));
    })
  );

  router.get(
    '/balance-trend',
    asyncHandler(async (req, res) => {
      const { startDate, endDate } = rangeQuerySchema.parse(req.query);
      ok(res, await getBalanceTrend(db, startDate, endDate));
    })
  );

  router.get(
    '/date-wise-balance',
    asyncHandler(async (req, res) => {
      const { startDate, endDate } = rangeQuerySchema.parse(req.query);
      ok(res, await getDailyBalanceRows(db, startDate, endDate));
    })
  );

  router.get(
    '/export',
    asyncHandler(async (req, res) => {
      const query = exportQuerySchema.parse(req.query);
      const { buffer, filename, contentType } = await generateReport(db, query);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.end(buffer);
    })
  );

  return router;
}
