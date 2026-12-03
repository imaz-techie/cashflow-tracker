# CashFlow — Cash & Expense Tracker

A modern, responsive cash flow and expense tracker for small businesses and personal finance.
Record cash in and cash out, see accurate balances derived from every transaction, explore
month-wise analytics, and export professional Excel and PDF reports.

Built with **React + TypeScript + Tailwind CSS** on the front end and **Node.js + Express +
PostgreSQL (Neon)** on the back end.

---

## Highlights

- **Dashboard** — summary cards, cash in vs cash out comparison, monthly cash flow, recent
  transactions, monthly summary and a balance-as-of-date lookup.
- **Cash In / Cash Out / Transaction History** — searchable, filterable, sortable ledger with
  running balances, pagination, add/edit/delete and detailed transaction views.
- **Reports & Analytics** — cash-flow bars, balance trend, expense distribution donut, monthly
  net-flow bars and a monthly summary table with totals.
- **Exports** — Excel and PDF for cash in, cash out, complete ledger, monthly summary and
  date-wise balances, always including filtered totals, closing balance and generation date.
- **Correct money handling** — `NUMERIC(15,2)` in PostgreSQL, integer paise (`BigInt`) in the
  API, `Intl.NumberFormat` for INR (₹) in the UI. Balances are never stored.
- **Polished UX** — light/dark/system themes, Framer Motion transitions, toasts, delete
  confirmation, loading skeletons, empty and error states, fully responsive layout.

---

## Tech stack

| Layer      | Technology                                                                 |
| ---------- | -------------------------------------------------------------------------- |
| Front end  | React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, Recharts, Lucide   |
| Data       | TanStack Query, React Router, react-hot-toast                               |
| Back end   | Node.js, Express, TypeScript, Zod                                           |
| Database   | PostgreSQL / Neon via `pg`                                                  |
| Exports    | ExcelJS (`.xlsx`), PDFKit (`.pdf`)                                         |
| Tests      | Vitest + Supertest, with an in-memory PostgreSQL emulator (`pg-mem`)        |

---

## Project structure

```
.
├── client/                     # React single-page application
│   ├── src/
│   │   ├── components/         # UI primitives, layout, charts, transactions, reports
│   │   ├── pages/              # Dashboard, Cash In, Cash Out, History, Reports, Settings
│   │   ├── lib/                # API client, query hooks, formatters, date presets
│   │   ├── providers/          # Theme provider
│   │   └── types.ts
│   └── vite.config.ts          # Dev server proxies /api → http://localhost:4000
├── server/                     # Express REST API
│   ├── sql/
│   │   ├── schema.sql          # Tables, constraints and indexes
│   │   └── triggers.sql        # Optional updated_at triggers for production
│   ├── src/
│   │   ├── routes/             # /api/transactions, /dashboard, /reports, /settings
│   │   ├── services/           # CRUD, analytics, exports, settings
│   │   ├── __tests__/          # API and money unit/integration tests
│   │   └── db/                 # PostgreSQL pool + pg-mem fallback
│   └── .env.example
└── package.json                # Workspace scripts
```

---

## Quick start (demo mode)

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev
```

- Web app: <http://localhost:5173>
- API: <http://localhost:4000>
- Health check: <http://localhost:4000/api/health>

If `DATABASE_URL` is not set, the API starts with a temporary **in-memory PostgreSQL
emulator**. Everything works, including CRUD, analytics and exports, but data is lost when the
server restarts. Use this for demos and local previews; configure Neon for persistence.

> The schema is applied automatically on API startup. Use `npm run db:setup` to also install
> the optional `updated_at` triggers.

---

## Connect Neon PostgreSQL

1. Create a project at [neon.tech](https://neon.tech) and copy the connection string
   (it usually ends with `?sslmode=require`).
2. Create `server/.env` from the example:

   ```bash
   cp server/.env.example server/.env
   ```

3. Set the values:

   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
   PORT=4000
   CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
   ```

4. Apply the schema and optional triggers:

   ```bash
   npm run db:setup
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

SSL is detected automatically for non-local hosts. Local PostgreSQL works too (use
`sslmode=disable` if needed).

---

## Production

```bash
npm run build     # builds client/dist and server/dist
NODE_ENV=production npm start
```

In production the Express server serves the built client from `client/dist` and all API
routes under `/api`. `DATABASE_URL` is required when `NODE_ENV=production`.

---

## Scripts

| Command            | Description                                                  |
| ------------------ | ------------------------------------------------------------ |
| `npm run dev`      | Run the API and Vite dev server together                     |
| `npm run build`    | Type-check and build the client, then compile the server     |
| `npm start`        | Start the compiled production server                         |
| `npm test`         | Run the server test suite                                    |
| `npm run db:setup` | Apply schema + triggers to the configured PostgreSQL database |

---

## Data model & calculation rules

**`transactions`**

| Column             | Type           | Notes                                            |
| ------------------ | -------------- | ------------------------------------------------ |
| `id`               | `UUID`         | Primary key, `gen_random_uuid()`                 |
| `transaction_type` | `VARCHAR(10)`  | `CASH_IN` or `CASH_OUT`                          |
| `transaction_date` | `DATE`         | Business date used for ordering and reports      |
| `particulars`      | `VARCHAR(255)` | Required description                             |
| `narration`        | `TEXT`         | Optional note                                    |
| `amount`           | `NUMERIC(15,2)`| Must be greater than zero                        |
| `created_at`       | `TIMESTAMPTZ`  | Deterministic tie-breaker for same-date records   |
| `updated_at`       | `TIMESTAMPTZ`  | Maintained by the API (and triggers in production)|

**`settings`** is a singleton row holding `opening_balance` (`NUMERIC(15,2)`, zero or positive)
and the display currency.

Calculation rules:

- Available balance = **opening balance + all cash in − all cash out**.
- A historical closing balance as of a date includes every transaction dated on or before that
  date, plus the opening balance.
- Same-date transactions are ordered by `created_at`, then `id`, so running balances are
  deterministic and reproducible.
- Monthly summaries carry the closing balance forward; months with no activity still appear
  with their opening/closing balances.
- Negative available/closing balances are allowed and displayed clearly.
- Amounts must be positive with at most two decimal places. Zero and negative amounts are
  rejected by both the client and the API.

---

## API overview

All JSON responses use the envelope `{ "success": true, "data": ... }`. Errors return
`{ "success": false, "error": { "message": "...", "code": "..." } }`.

| Method   | Endpoint                                  | Description                                      |
| -------- | ----------------------------------------- | ------------------------------------------------ |
| `GET`    | `/api/health`                             | API status and database mode                     |
| `GET`    | `/api/transactions`                       | Filter, search, sort and paginate transactions   |
| `GET`    | `/api/transactions/:id`                   | Single transaction with running balance          |
| `POST`   | `/api/transactions`                       | Create a transaction                             |
| `PUT`    | `/api/transactions/:id`                   | Update a transaction                             |
| `DELETE` | `/api/transactions/:id`                   | Delete a transaction                             |
| `GET`    | `/api/dashboard/summary`                  | Period + all-time totals and available balance   |
| `GET`    | `/api/dashboard/cash-flow`                | Day/month cash-flow series                       |
| `GET`    | `/api/dashboard/recent-transactions`      | Latest transactions                              |
| `GET`    | `/api/dashboard/historical-balance?date=` | Closing balance as of a date                     |
| `GET`    | `/api/reports/monthly-summary`            | Month-wise movement and closing balances         |
| `GET`    | `/api/reports/expense-distribution`       | Cash-out grouped by particulars                  |
| `GET`    | `/api/reports/balance-trend`              | Month-end balance trend                          |
| `GET`    | `/api/reports/date-wise-balance`          | Daily opening/closing balance rows               |
| `GET`    | `/api/reports/export`                     | Excel or PDF download                            |
| `GET`    | `/api/settings`                           | Opening balance and currency                     |
| `PUT`    | `/api/settings`                           | Update the opening balance                       |

**Transaction list query parameters:** `transactionType`, `startDate`, `endDate`, `search`,
`sortBy` (`date` or `amount`), `sortOrder` (`asc`/`desc`), `page`, `limit` (max 100).

**Export query parameters:** `report` = `cash-in` | `cash-out` | `all` | `monthly` | `balance`,
`format` = `xlsx` | `pdf`, plus `startDate` and `endDate`.

Create/update payload:

```json
{
  "transactionType": "CASH_IN",
  "transactionDate": "2026-12-03",
  "particulars": "Client payment",
  "narration": "Invoice #1042",
  "amount": "5000.50"
}
```

---

## Reports & exports

- **Filter presets** — Current month, Previous month, Last 3 months, Last 6 months, Current
  year, plus a custom date range. Transaction history also offers All time.
- **Excel** — formatted worksheets with branded headers, currency number formats, banded
  rows, column widths, totals and the closing balance.
- **PDF** — print-ready A4 tables with repeated headers, page numbers, totals, closing balance
  and generation timestamp. Amounts use an `INR` prefix because the built-in Helvetica font
  does not contain the ₹ glyph.
- **Report scope** — always limited to the selected date range; totals and the closing balance
  reflect that range.

---

## Tests

```bash
npm test
```

The suite runs against an isolated in-memory PostgreSQL database and covers:

- money parsing/rounding and validation edge cases;
- create, read, update and delete flows;
- validation failures (zero/negative amounts, bad dates, empty particulars);
- filtering, search, sorting and pagination;
- deterministic running balances across same-date transactions;
- dashboard totals, all-time vs period values and historical closing balances;
- monthly summary, expense distribution and balance trend;
- Excel/PDF exports (content type, filename and document signatures).

Current status: **26 tests passing**.

---

## Environment variables

| Variable       | Default                                             | Description                                |
| -------------- | --------------------------------------------------- | ------------------------------------------ |
| `DATABASE_URL` | _(empty)_                                           | PostgreSQL/Neon connection string          |
| `PORT`         | `4000`                                              | API port                                   |
| `CORS_ORIGIN`  | `http://localhost:5173,http://127.0.0.1:5173`       | Comma-separated allowed origins            |
| `NODE_ENV`     | _(unset)_                                           | `production` serves the built SPA          |

---

## Notes

- The in-memory fallback is intended for development, previews and tests only. Always point
  `DATABASE_URL` at Neon (or another PostgreSQL instance) for persistent data.
- The opening balance can be zero but never negative; it is included in every balance,
  monthly summary and export.
- No authentication is included — deploy behind your own access control if the app is public.
