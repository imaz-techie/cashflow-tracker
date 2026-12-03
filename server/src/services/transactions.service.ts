import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import { toDateOnly } from '../lib/dates';
import {
  amountToString,
  centsToString,
  signedCents,
  toSignedCents
} from '../lib/money';
import { ApiError, notFoundError } from '../lib/http';
import type { TransactionInput, TransactionListQuery } from '../validation';

export type TransactionType = 'CASH_IN' | 'CASH_OUT';

export interface Transaction {
  id: string;
  transactionType: TransactionType;
  date: string;
  particulars: string;
  narration: string | null;
  gcnNumber: string | null;
  amount: string;
  createdAt: string | null;
  updatedAt: string | null;
  runningBalance?: string;
}

interface TransactionRow {
  id: string;
  transaction_type: TransactionType;
  transaction_date: string | Date;
  particulars: string;
  narration: string | null;
  gcn_number: string | null;
  amount: string;
  created_at: string | Date;
  updated_at: string | Date;
}

const COLUMNS = `
  id, transaction_type, transaction_date, particulars, narration, gcn_number,
  amount, created_at, updated_at
`;

export function mapTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    transactionType: row.transaction_type,
    date: toDateOnly(row.transaction_date),
    particulars: row.particulars,
    narration: row.narration ?? null,
    gcnNumber: row.gcn_number ?? null,
    amount: amountToString(row.amount),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null
  };
}

interface WhereResult {
  clause: string;
  params: unknown[];
}

function buildWhere(query: {
  transactionType?: TransactionType;
  startDate?: string;
  endDate?: string;
  search?: string;
}): WhereResult {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.transactionType) {
    params.push(query.transactionType);
    conditions.push(`transaction_type = $${params.length}`);
  }
  if (query.startDate) {
    params.push(query.startDate);
    conditions.push(`transaction_date >= $${params.length}`);
  }
  if (query.endDate) {
    params.push(query.endDate);
    conditions.push(`transaction_date <= $${params.length}`);
  }
  if (query.search) {
    params.push(`%${query.search}%`);
    conditions.push(
      `(particulars ILIKE $${params.length} OR COALESCE(narration, '') ILIKE $${params.length} OR COALESCE(gcn_number, '') ILIKE $${params.length})`
    );
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params
  };
}

const SORT_COLUMNS: Record<'date' | 'amount' | 'createdAt', string> = {
  date: 'transaction_date',
  amount: 'amount',
  createdAt: 'created_at'
};

export interface TransactionTotals {
  cashIn: string;
  cashOut: string;
  net: string;
  count: number;
}

async function getTotals(db: Db, where: WhereResult): Promise<TransactionTotals> {
  const result = await db.query<{ cash_in: string; cash_out: string; total: string }>(
    `SELECT
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE 0 END), 0) AS cash_in,
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS cash_out,
       COUNT(*) AS total
     FROM transactions
     ${where.clause}`,
    where.params
  );
  const row = result.rows[0];
  const cashIn = amountToString(row?.cash_in ?? 0);
  const cashOut = amountToString(row?.cash_out ?? 0);
  return {
    cashIn,
    cashOut,
    net: centsToString(toSignedCents(cashIn) - toSignedCents(cashOut)),
    count: Number(row?.total ?? 0)
  };
}

/** Balance after each transaction, calculated from the opening balance. */
export async function buildRunningBalances(
  db: Db,
  openingBalance: string
): Promise<Map<string, string>> {
  const result = await db.query<{
    id: string;
    transaction_type: TransactionType;
    amount: string;
  }>(
    `SELECT id, transaction_type, amount
     FROM transactions
     ORDER BY transaction_date ASC, created_at ASC, id ASC`
  );

  let balance = toSignedCents(openingBalance);
  const map = new Map<string, string>();
  for (const row of result.rows) {
    balance += signedCents(row.transaction_type, row.amount);
    map.set(row.id.toLowerCase(), centsToString(balance));
  }
  return map;
}

export interface TransactionListResult {
  items: Transaction[];
  totals: TransactionTotals;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listTransactions(
  db: Db,
  query: TransactionListQuery
): Promise<TransactionListResult> {
  const where = buildWhere(query);
  const totals = await getTotals(db, where);
  const offset = (query.page - 1) * query.limit;
  const direction = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
  const sortColumn = SORT_COLUMNS[query.sortBy];

  const result = await db.query<TransactionRow>(
    `SELECT ${COLUMNS}
     FROM transactions
     ${where.clause}
     ORDER BY ${sortColumn} ${direction}, created_at ${direction}, id ${direction}
     LIMIT ${query.limit} OFFSET ${offset}`,
    where.params
  );

  return {
    items: result.rows.map(mapTransaction),
    totals,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: totals.count,
      totalPages: Math.max(1, Math.ceil(totals.count / query.limit))
    }
  };
}

/** All rows matching filters, in chronological order. Used by exports. */
export async function listAllTransactions(
  db: Db,
  query: Pick<TransactionListQuery, 'transactionType' | 'startDate' | 'endDate'>
): Promise<{ items: Transaction[]; totals: TransactionTotals }> {
  const where = buildWhere(query);
  const result = await db.query<TransactionRow>(
    `SELECT ${COLUMNS}
     FROM transactions
     ${where.clause}
     ORDER BY transaction_date ASC, created_at ASC, id ASC`,
    where.params
  );
  const totals = await getTotals(db, where);
  return { items: result.rows.map(mapTransaction), totals };
}

export async function getTransaction(db: Db, id: string): Promise<Transaction> {
  const result = await db.query<TransactionRow>(
    `SELECT ${COLUMNS} FROM transactions WHERE id = $1`,
    [id]
  );
  if (result.rows.length === 0) throw notFoundError('Transaction');
  return mapTransaction(result.rows[0]);
}

export async function createTransaction(
  db: Db,
  input: TransactionInput
): Promise<Transaction> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const result = await db.query<TransactionRow>(
    `INSERT INTO transactions
       (id, transaction_type, transaction_date, particulars, narration, gcn_number, amount, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
     RETURNING ${COLUMNS}`,
    [
      id,
      input.transactionType,
      input.transactionDate,
      input.particulars,
      input.narration,
      input.gcnNumber,
      amountToString(input.amount),
      now
    ]
  );
  return mapTransaction(result.rows[0]);
}

export async function updateTransaction(
  db: Db,
  id: string,
  input: TransactionInput
): Promise<Transaction> {
  const result = await db.query<TransactionRow>(
    `UPDATE transactions
     SET transaction_type = $1,
         transaction_date = $2,
         particulars = $3,
         narration = $4,
         gcn_number = $5,
         amount = $6,
         updated_at = $7
     WHERE id = $8
     RETURNING ${COLUMNS}`,
    [
      input.transactionType,
      input.transactionDate,
      input.particulars,
      input.narration,
      input.gcnNumber,
      amountToString(input.amount),
      new Date().toISOString(),
      id
    ]
  );
  if (result.rows.length === 0) throw notFoundError('Transaction');
  return mapTransaction(result.rows[0]);
}

export async function deleteTransaction(db: Db, id: string): Promise<void> {
  const result = await db.query(`DELETE FROM transactions WHERE id = $1 RETURNING id`, [id]);
  if (!result.rows || result.rows.length === 0) throw notFoundError('Transaction');
}

export function assertUuid(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, 'Invalid transaction id', 'INVALID_ID');
  }
}
