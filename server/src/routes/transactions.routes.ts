import { Router } from 'express';
import type { Db } from '../db';
import { asyncHandler, ok } from '../lib/http';
import {
  transactionInputSchema,
  transactionListQuerySchema
} from '../validation';
import {
  assertUuid,
  buildRunningBalances,
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction
} from '../services/transactions.service';
import { getSettings } from '../services/settings.service';

export function transactionsRouter(db: Db): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = transactionListQuerySchema.parse(req.query);
      const result = await listTransactions(db, query);
      const settings = await getSettings(db);
      const runningBalances = await buildRunningBalances(db, settings.openingBalance);

      ok(
        res,
        result.items.map((item) => ({
          ...item,
          runningBalance: runningBalances.get(item.id.toLowerCase()) ?? item.amount
        })),
        { pagination: result.pagination, totals: result.totals }
      );
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id);
      ok(res, await getTransaction(db, req.params.id));
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const input = transactionInputSchema.parse(req.body);
      ok(res, await createTransaction(db, input), undefined, 201);
    })
  );

  router.put(
    '/:id',
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id);
      const input = transactionInputSchema.parse(req.body);
      ok(res, await updateTransaction(db, req.params.id, input));
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id);
      await deleteTransaction(db, req.params.id);
      ok(res, { deleted: true });
    })
  );

  return router;
}
