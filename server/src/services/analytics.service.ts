import type { Db } from '../db';
import { monthKey, monthKeysBetween, toDateOnly } from '../lib/dates';
import { centsToString, toSignedCents } from '../lib/money';
import { getSettings } from './settings.service';
import { mapTransaction, type Transaction, type TransactionType } from './transactions.service';

interface RawTransactionRow {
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

export interface DashboardSummary {
  period: {
    startDate: string;
    endDate: string;
    cashIn: string;
    cashOut: string;
    netFlow: string;
    transactionCount: number;
    openingBalance: string;
    closingBalance: string;
  };
  allTime: {
    cashIn: string;
    cashOut: string;
    transactionCount: number;
  };
  openingBalance: string;
  availableBalance: string;
}

export async function getDashboardSummary(
  db: Db,
  startDate: string,
  endDate: string
): Promise<DashboardSummary> {
  const settings = await getSettings(db);

  const result = await db.query<{
    period_in: string;
    period_out: string;
    period_count: string;
    before_in: string;
    before_out: string;
    all_in: string;
    all_out: string;
    all_count: string;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN transaction_date >= $1 AND transaction_date <= $2
                         AND transaction_type = 'CASH_IN' THEN amount ELSE 0 END), 0) AS period_in,
       COALESCE(SUM(CASE WHEN transaction_date >= $1 AND transaction_date <= $2
                         AND transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS period_out,
       COALESCE(SUM(CASE WHEN transaction_date >= $1 AND transaction_date <= $2
                         THEN 1 ELSE 0 END), 0) AS period_count,
       COALESCE(SUM(CASE WHEN transaction_date < $1
                         AND transaction_type = 'CASH_IN' THEN amount ELSE 0 END), 0) AS before_in,
       COALESCE(SUM(CASE WHEN transaction_date < $1
                         AND transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS before_out,
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE 0 END), 0) AS all_in,
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS all_out,
       COALESCE(COUNT(*), 0) AS all_count
     FROM transactions`,
    [startDate, endDate]
  );

  const row = result.rows[0];
  const openingCents = toSignedCents(settings.openingBalance);
  const periodInCents = toSignedCents(row?.period_in ?? 0);
  const periodOutCents = toSignedCents(row?.period_out ?? 0);
  const periodOpeningCents =
    openingCents + toSignedCents(row?.before_in ?? 0) - toSignedCents(row?.before_out ?? 0);
  const closingCents = periodOpeningCents + periodInCents - periodOutCents;
  const availableCents =
    openingCents + toSignedCents(row?.all_in ?? 0) - toSignedCents(row?.all_out ?? 0);

  return {
    period: {
      startDate,
      endDate,
      cashIn: centsToString(periodInCents),
      cashOut: centsToString(periodOutCents),
      netFlow: centsToString(periodInCents - periodOutCents),
      transactionCount: Number(row?.period_count ?? 0),
      openingBalance: centsToString(periodOpeningCents),
      closingBalance: centsToString(closingCents)
    },
    allTime: {
      cashIn: centsToString(toSignedCents(row?.all_in ?? 0)),
      cashOut: centsToString(toSignedCents(row?.all_out ?? 0)),
      transactionCount: Number(row?.all_count ?? 0)
    },
    openingBalance: settings.openingBalance,
    availableBalance: centsToString(availableCents)
  };
}

export interface CashFlowPoint {
  period: string;
  cashIn: string;
  cashOut: string;
  net: string;
}

export interface CashFlowSeries {
  granularity: 'day' | 'month';
  points: CashFlowPoint[];
  totals: { cashIn: string; cashOut: string; net: string };
}

function eachDate(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export async function getCashFlow(
  db: Db,
  startDate: string,
  endDate: string,
  requestedGranularity?: 'day' | 'month'
): Promise<CashFlowSeries> {
  const spanDays =
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
  const granularity = requestedGranularity ?? (spanDays > 62 ? 'month' : 'day');

  const result = await db.query<{
    transaction_date: string;
    transaction_type: TransactionType;
    amount: string;
  }>(
    `SELECT transaction_date, transaction_type, amount
     FROM transactions
     WHERE transaction_date >= $1 AND transaction_date <= $2
     ORDER BY transaction_date ASC, created_at ASC, id ASC`,
    [startDate, endDate]
  );

  const grouped = new Map<string, { cashIn: bigint; cashOut: bigint }>();
  const keys =
    granularity === 'day' ? eachDate(startDate, endDate) : monthKeysBetween(startDate, endDate);

  for (const key of keys) grouped.set(key, { cashIn: 0n, cashOut: 0n });
  for (const row of result.rows) {
    const date = toDateOnly(row.transaction_date);
    const key = granularity === 'day' ? date : monthKey(date);
    const bucket = grouped.get(key) ?? { cashIn: 0n, cashOut: 0n };
    const cents = toSignedCents(row.amount);
    if (row.transaction_type === 'CASH_IN') bucket.cashIn += cents;
    else bucket.cashOut += cents;
    grouped.set(key, bucket);
  }

  let totalIn = 0n;
  let totalOut = 0n;
  const points: CashFlowPoint[] = [...grouped.entries()].map(([period, value]) => {
    totalIn += value.cashIn;
    totalOut += value.cashOut;
    return {
      period,
      cashIn: centsToString(value.cashIn),
      cashOut: centsToString(value.cashOut),
      net: centsToString(value.cashIn - value.cashOut)
    };
  });

  return {
    granularity,
    points,
    totals: {
      cashIn: centsToString(totalIn),
      cashOut: centsToString(totalOut),
      net: centsToString(totalIn - totalOut)
    }
  };
}

const RAW_COLUMNS = `
  id, transaction_type, transaction_date, particulars, narration, gcn_number,
  amount, created_at, updated_at
`;

export async function getRecentTransactions(db: Db, limit: number): Promise<Transaction[]> {
  const result = await db.query<RawTransactionRow>(
    `SELECT ${RAW_COLUMNS}
     FROM transactions
     ORDER BY transaction_date DESC, created_at DESC, id DESC
     LIMIT ${limit}`
  );
  return result.rows.map(mapTransaction);
}

export interface HistoricalBalance {
  asOfDate: string;
  cashIn: string;
  cashOut: string;
  openingBalance: string;
  closingBalance: string;
  transactionCount: number;
  isNegative: boolean;
}

export async function getHistoricalBalance(db: Db, asOfDate: string): Promise<HistoricalBalance> {
  const settings = await getSettings(db);
  const result = await db.query<{
    cash_in: string;
    cash_out: string;
    total: string;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE 0 END), 0) AS cash_in,
       COALESCE(SUM(CASE WHEN transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS cash_out,
       COUNT(*) AS total
     FROM transactions
     WHERE transaction_date <= $1`,
    [asOfDate]
  );
  const row = result.rows[0];
  const cashIn = toSignedCents(row?.cash_in ?? 0);
  const cashOut = toSignedCents(row?.cash_out ?? 0);
  const closing = toSignedCents(settings.openingBalance) + cashIn - cashOut;

  return {
    asOfDate,
    cashIn: centsToString(cashIn),
    cashOut: centsToString(cashOut),
    openingBalance: settings.openingBalance,
    closingBalance: centsToString(closing),
    transactionCount: Number(row?.total ?? 0),
    isNegative: closing < 0n
  };
}

export interface MonthlySummaryPoint {
  month: string;
  cashIn: string;
  cashOut: string;
  netFlow: string;
  closingBalance: string;
  transactionCount: number;
}

export interface MonthlySummary {
  openingBalance: string;
  closingBalance: string;
  months: MonthlySummaryPoint[];
  totals: {
    cashIn: string;
    cashOut: string;
    netFlow: string;
    transactionCount: number;
  };
}

export async function getMonthlySummary(
  db: Db,
  startDate: string,
  endDate: string
): Promise<MonthlySummary> {
  const settings = await getSettings(db);

  const before = await db.query<{ delta: string }>(
    `SELECT COALESCE(SUM(
       CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE -amount END
     ), 0) AS delta
     FROM transactions WHERE transaction_date < $1`,
    [startDate]
  );

  const rows = await db.query<{
    transaction_date: string;
    transaction_type: TransactionType;
    amount: string;
  }>(
    `SELECT transaction_date, transaction_type, amount
     FROM transactions
     WHERE transaction_date >= $1 AND transaction_date <= $2
     ORDER BY transaction_date ASC, created_at ASC, id ASC`,
    [startDate, endDate]
  );

  const months = monthKeysBetween(startDate, endDate);
  const buckets = new Map<string, { cashIn: bigint; cashOut: bigint; count: number }>();
  for (const month of months) buckets.set(month, { cashIn: 0n, cashOut: 0n, count: 0 });

  for (const row of rows.rows) {
    const key = monthKey(toDateOnly(row.transaction_date));
    const bucket = buckets.get(key) ?? { cashIn: 0n, cashOut: 0n, count: 0 };
    const cents = toSignedCents(row.amount);
    if (row.transaction_type === 'CASH_IN') bucket.cashIn += cents;
    else bucket.cashOut += cents;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  let running =
    toSignedCents(settings.openingBalance) + toSignedCents(before.rows[0]?.delta ?? 0);
  let totalIn = 0n;
  let totalOut = 0n;
  let totalCount = 0;

  const points: MonthlySummaryPoint[] = months.map((month) => {
    const bucket = buckets.get(month) ?? { cashIn: 0n, cashOut: 0n, count: 0 };
    running += bucket.cashIn - bucket.cashOut;
    totalIn += bucket.cashIn;
    totalOut += bucket.cashOut;
    totalCount += bucket.count;
    return {
      month,
      cashIn: centsToString(bucket.cashIn),
      cashOut: centsToString(bucket.cashOut),
      netFlow: centsToString(bucket.cashIn - bucket.cashOut),
      closingBalance: centsToString(running),
      transactionCount: bucket.count
    };
  });

  return {
    openingBalance: centsToString(
      toSignedCents(settings.openingBalance) + toSignedCents(before.rows[0]?.delta ?? 0)
    ),
    closingBalance: centsToString(running),
    months: points,
    totals: {
      cashIn: centsToString(totalIn),
      cashOut: centsToString(totalOut),
      netFlow: centsToString(totalIn - totalOut),
      transactionCount: totalCount
    }
  };
}

export interface ExpenseDistributionItem {
  particular: string;
  amount: string;
  percentage: number;
  transactionCount: number;
}

export async function getExpenseDistribution(
  db: Db,
  startDate: string,
  endDate: string
): Promise<{ items: ExpenseDistributionItem[]; total: string }> {
  const result = await db.query<{ particulars: string; total: string; total_count: string }>(
    `SELECT particulars, SUM(amount) AS total, COUNT(*) AS total_count
     FROM transactions
     WHERE transaction_type = 'CASH_OUT'
       AND transaction_date >= $1
       AND transaction_date <= $2
     GROUP BY particulars
     ORDER BY SUM(amount) DESC, particulars ASC`,
    [startDate, endDate]
  );

  const totalCents = result.rows.reduce((sum, row) => sum + toSignedCents(row.total), 0n);
  const items = result.rows.map((row) => {
    const cents = toSignedCents(row.total);
    const percentage =
      totalCents === 0n ? 0 : Number((cents * 10_000n) / totalCents) / 100;
    return {
      particular: row.particulars,
      amount: centsToString(cents),
      percentage,
      transactionCount: Number(row.total_count)
    };
  });

  return { items, total: centsToString(totalCents) };
}

export interface BalanceTrendPoint {
  month: string;
  closingBalance: string;
  netFlow: string;
}

export async function getBalanceTrend(
  db: Db,
  startDate: string,
  endDate: string
): Promise<{ points: BalanceTrendPoint[]; openingBalance: string; closingBalance: string }> {
  const summary = await getMonthlySummary(db, startDate, endDate);
  return {
    openingBalance: summary.openingBalance,
    closingBalance: summary.closingBalance,
    points: summary.months.map((month) => ({
      month: month.month,
      closingBalance: month.closingBalance,
      netFlow: month.netFlow
    }))
  };
}

export interface DailyBalanceRow {
  date: string;
  openingBalance: string;
  cashIn: string;
  cashOut: string;
  closingBalance: string;
  transactionCount: number;
}

/** Date-wise balance rows for exports (dates that have transactions). */
export async function getDailyBalanceRows(
  db: Db,
  startDate: string,
  endDate: string
): Promise<{ rows: DailyBalanceRow[]; openingBalance: string; closingBalance: string }> {
  const settings = await getSettings(db);
  const before = await db.query<{ delta: string }>(
    `SELECT COALESCE(SUM(
       CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE -amount END
     ), 0) AS delta
     FROM transactions WHERE transaction_date < $1`,
    [startDate]
  );

  const rows = await db.query<{
    transaction_date: string;
    transaction_type: TransactionType;
    amount: string;
  }>(
    `SELECT transaction_date, transaction_type, amount
     FROM transactions
     WHERE transaction_date >= $1 AND transaction_date <= $2
     ORDER BY transaction_date ASC, created_at ASC, id ASC`,
    [startDate, endDate]
  );

  let running =
    toSignedCents(settings.openingBalance) + toSignedCents(before.rows[0]?.delta ?? 0);
  const openingBalance = centsToString(running);
  const grouped = new Map<string, { cashIn: bigint; cashOut: bigint; count: number }>();

  for (const row of rows.rows) {
    const date = toDateOnly(row.transaction_date);
    const bucket = grouped.get(date) ?? { cashIn: 0n, cashOut: 0n, count: 0 };
    const cents = toSignedCents(row.amount);
    if (row.transaction_type === 'CASH_IN') bucket.cashIn += cents;
    else bucket.cashOut += cents;
    bucket.count += 1;
    grouped.set(date, bucket);
  }

  const result: DailyBalanceRow[] = [];
  for (const [date, bucket] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const opening = running;
    running += bucket.cashIn - bucket.cashOut;
    result.push({
      date,
      openingBalance: centsToString(opening),
      cashIn: centsToString(bucket.cashIn),
      cashOut: centsToString(bucket.cashOut),
      closingBalance: centsToString(running),
      transactionCount: bucket.count
    });
  }

  return {
    rows: result,
    openingBalance,
    closingBalance: centsToString(running)
  };
}
