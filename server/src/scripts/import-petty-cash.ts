import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config';
import { createDatabase } from '../db';
import { amountToString } from '../lib/money';
import { getSettings, updateSettings } from '../services/settings.service';
import { buildRunningBalances } from '../services/transactions.service';

interface PettyCashRow {
  sno?: number;
  voucher_no: string;
  date: string;
  type: 'Sent' | 'Received' | string;
  particulars: string;
  vendor?: string;
  paid_to?: string;
  amount: number;
  ref_no?: string;
  remarks?: string;
  balance?: number;
  seed?: boolean;
}

interface PettyCashExport {
  version?: number;
  summary?: {
    receipts?: number;
    payments?: number;
    balance?: number;
  };
  rows: PettyCashRow[];
}

function blank(value: string | undefined | null): boolean {
  const text = (value ?? '').trim();
  return text === '' || text === '—';
}

/** Convert DD-MM-YYYY → YYYY-MM-DD */
function parseDisplayDate(value: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value.trim());
  if (!match) {
    throw new Error(`Unexpected date format: ${value}`);
  }
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

function buildNarration(row: PettyCashRow): string | null {
  const parts: string[] = [`Voucher: ${row.voucher_no}`];
  if (!blank(row.vendor)) parts.push(`Vendor: ${row.vendor!.trim()}`);
  if (!blank(row.paid_to)) parts.push(`Paid to: ${row.paid_to!.trim()}`);
  if (!blank(row.ref_no)) parts.push(`Ref: ${row.ref_no!.trim()}`);
  if (!blank(row.remarks)) parts.push(`Remarks: ${row.remarks!.trim()}`);
  const narration = parts.join('\n');
  return narration.length > 2000 ? narration.slice(0, 2000) : narration;
}

function loadExport(filePath: string): PettyCashExport {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PettyCashExport;
  if (!Array.isArray(raw.rows) || raw.rows.length === 0) {
    throw new Error('Import file has no rows');
  }
  return raw;
}

async function main(): Promise<void> {
  if (!config.databaseUrl) {
    console.error('DATABASE_URL is not set. Add it to server/.env before importing.');
    process.exit(1);
  }

  const filePath = path.resolve(
    __dirname,
    '../../data/petty_cash_local_2026-12-03.json'
  );
  const data = loadExport(filePath);

  // Chronological order: oldest first (source file is newest-first).
  const chronological = [...data.rows].sort((a, b) => {
    const dateA = parseDisplayDate(a.date);
    const dateB = parseDisplayDate(b.date);
    if (dateA !== dateB) return dateA < dateB ? -1 : 1;
    const snoA = a.sno ?? 0;
    const snoB = b.sno ?? 0;
    // Higher sno = older in the source list.
    if (snoA !== snoB) return snoB - snoA;
    return a.voucher_no.localeCompare(b.voucher_no);
  });

  const { db, close } = await createDatabase();
  try {
    await getSettings(db);
    await updateSettings(db, { openingBalance: '0', currency: 'INR' });
    await db.query('DELETE FROM transactions');

    const baseTime = Date.parse('2026-10-11T00:00:00.000Z');
    let cashIn = 0;
    let cashOut = 0;

    for (let index = 0; index < chronological.length; index += 1) {
      const row = chronological[index];
      const transactionType = row.type === 'Received' ? 'CASH_IN' : 'CASH_OUT';
      const amount = Math.abs(Number(row.amount));
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error(`Invalid amount for ${row.voucher_no}: ${row.amount}`);
      }

      const particulars = row.particulars.trim().slice(0, 255);
      if (!particulars) {
        throw new Error(`Missing particulars for ${row.voucher_no}`);
      }

      const createdAt = new Date(baseTime + index * 1000).toISOString();
      await db.query(
        `INSERT INTO transactions
           (id, transaction_type, transaction_date, particulars, narration, amount, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)`,
        [
          randomUUID(),
          transactionType,
          parseDisplayDate(row.date),
          particulars,
          buildNarration(row),
          amountToString(amount),
          createdAt
        ]
      );

      if (transactionType === 'CASH_IN') cashIn += amount;
      else cashOut += amount;
    }

    const balances = await buildRunningBalances(db, '0');
    const latestBalance = [...balances.values()].at(-1) ?? '0';
    const count = await db.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM transactions');

    console.log('Import complete');
    console.log(`  rows:        ${count.rows[0]?.total}`);
    console.log(`  cash in:     ${amountToString(cashIn)}`);
    console.log(`  cash out:    ${amountToString(cashOut)}`);
    console.log(`  net balance: ${latestBalance}`);
    console.log(`  expected:    receipts ${data.summary?.receipts ?? 'n/a'}, payments ${data.summary?.payments ?? 'n/a'}, balance ${data.summary?.balance ?? 'n/a'}`);
    console.log('  (row-derived expected: 95174 / 94225 / 949)');
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error('Import failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
