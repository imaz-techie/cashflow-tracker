import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import { toIso } from '../lib/dates';
import { addAmounts, amountToString } from '../lib/money';

export interface Settings {
  id: string;
  openingBalance: string;
  currency: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface SettingsRow {
  id: string;
  opening_balance: string;
  currency: string;
  created_at: string | Date;
  updated_at: string | Date;
}

const SELECT_SETTINGS = `
  SELECT id, opening_balance, currency, created_at, updated_at
  FROM settings
  ORDER BY created_at ASC, id ASC
  LIMIT 1
`;

function mapSettings(row: SettingsRow): Settings {
  return {
    id: row.id,
    openingBalance: amountToString(row.opening_balance),
    currency: row.currency,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

export async function getSettings(db: Db): Promise<Settings> {
  const existing = await db.query<SettingsRow>(SELECT_SETTINGS);
  if (existing.rows.length > 0) {
    return mapSettings(existing.rows[0]);
  }

  const now = new Date().toISOString();
  const inserted = await db.query<SettingsRow>(
    `INSERT INTO settings (id, singleton, opening_balance, currency, created_at, updated_at)
     VALUES ($1, TRUE, 0, 'INR', $2, $2)
     RETURNING id, opening_balance, currency, created_at, updated_at`,
    [randomUUID(), now]
  );
  return mapSettings(inserted.rows[0]);
}

export async function updateSettings(
  db: Db,
  input: { openingBalance: string; currency: string }
): Promise<Settings> {
  const current = await getSettings(db);
  const updated = await db.query<SettingsRow>(
    `UPDATE settings
     SET opening_balance = $1, currency = $2, updated_at = $3
     WHERE id = $4
     RETURNING id, opening_balance, currency, created_at, updated_at`,
    [amountToString(input.openingBalance), input.currency, new Date().toISOString(), current.id]
  );
  return mapSettings(updated.rows[0]);
}

/** Opening balance plus the signed total of every transaction before `startDate`. */
export async function balanceBefore(db: Db, startDate: string): Promise<string> {
  const settings = await getSettings(db);
  const result = await db.query<{ delta: string }>(
    `SELECT COALESCE(SUM(
        CASE WHEN transaction_type = 'CASH_IN' THEN amount ELSE -amount END
      ), 0) AS delta
     FROM transactions
     WHERE transaction_date < $1`,
    [startDate]
  );
  return addAmounts(settings.openingBalance, result.rows[0]?.delta ?? '0');
}
