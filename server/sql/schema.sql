-- CashFlow — PostgreSQL schema (Neon compatible)
-- Amounts are stored as NUMERIC(15,2) and every balance is derived at query time.
-- Balances are never stored or incrementally updated.

CREATE TABLE IF NOT EXISTS transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_type  VARCHAR(10) NOT NULL,
  transaction_date  DATE NOT NULL,
  particulars       VARCHAR(255) NOT NULL,
  narration         TEXT,
  gcn_number        VARCHAR(100),
  amount            NUMERIC(15,2) NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transactions_type_check
    CHECK (transaction_type IN ('CASH_IN', 'CASH_OUT')),
  CONSTRAINT transactions_particulars_check
    CHECK (particulars <> ''),
  CONSTRAINT transactions_amount_check
    CHECK (amount > 0 AND amount <= 9999999999999.99)
);

-- Safe for existing Neon databases created before gcn_number existed.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS gcn_number VARCHAR(100);

CREATE TABLE IF NOT EXISTS settings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton        BOOLEAN NOT NULL DEFAULT TRUE UNIQUE,
  opening_balance  NUMERIC(15,2) NOT NULL DEFAULT 0,
  currency         VARCHAR(10) NOT NULL DEFAULT 'INR',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT settings_opening_balance_check
    CHECK (opening_balance >= 0 AND opening_balance <= 9999999999999.99),
  CONSTRAINT settings_singleton_check CHECK (singleton = TRUE)
);

-- Chronological access + deterministic ordering for running balances.
CREATE INDEX IF NOT EXISTS idx_transactions_date_created
  ON transactions (transaction_date, created_at, id);

CREATE INDEX IF NOT EXISTS idx_transactions_type_date
  ON transactions (transaction_type, transaction_date);

CREATE INDEX IF NOT EXISTS idx_transactions_particulars
  ON transactions (particulars);

-- Row-level triggers adding an extra safety net for updated_at live in triggers.sql.
