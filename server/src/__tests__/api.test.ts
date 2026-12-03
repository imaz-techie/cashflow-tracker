import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import type { Db } from '../db';
import { createTestDatabase } from '../db/testing';

let db: Db;
let app: Express;

const tx = (overrides: Record<string, unknown> = {}) => ({
  transactionType: 'CASH_IN',
  transactionDate: '2026-12-01',
  particulars: 'Client payment',
  narration: 'Invoice #100',
  amount: '10000.00',
  ...overrides
});

beforeEach(async () => {
  db = await createTestDatabase();
  app = createApp(db);
});

async function create(overrides: Record<string, unknown> = {}) {
  const response = await request(app).post('/api/transactions').send(tx(overrides));
  expect(response.status).toBe(201);
  return response.body.data as { id: string; amount: string; transactionType: string };
}

describe('settings', () => {
  it('creates default settings once', async () => {
    const first = await request(app).get('/api/settings');
    const second = await request(app).get('/api/settings');
    expect(first.status).toBe(200);
    expect(first.body.data.openingBalance).toBe('0.00');
    expect(first.body.data.currency).toBe('INR');
    expect(second.body.data.id).toBe(first.body.data.id);
  });

  it('updates the opening balance and includes it in the available balance', async () => {
    await request(app).put('/api/settings').send({ openingBalance: '10000.50', currency: 'INR' });
    await create({ amount: '1250.50' });

    const summary = await request(app)
      .get('/api/dashboard/summary')
      .query({ startDate: '2026-12-01', endDate: '2026-12-31' });

    expect(summary.body.data.openingBalance).toBe('10000.50');
    expect(summary.body.data.availableBalance).toBe('11251.00');
    expect(summary.body.data.period.cashIn).toBe('1250.50');
  });
});

describe('transactions CRUD & validation', () => {
  it('creates, reads, updates and deletes a transaction', async () => {
    const created = await create({ amount: '1250.50' });
    expect(created.amount).toBe('1250.50');

    const fetched = await request(app).get(`/api/transactions/${created.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.particulars).toBe('Client payment');

    const updated = await request(app)
      .put(`/api/transactions/${created.id}`)
      .send(tx({ amount: '2000.25', particulars: 'Updated payment' }));
    expect(updated.status).toBe(200);
    expect(updated.body.data.amount).toBe('2000.25');

    const removed = await request(app).delete(`/api/transactions/${created.id}`);
    expect(removed.status).toBe(200);

    const missing = await request(app).get(`/api/transactions/${created.id}`);
    expect(missing.status).toBe(404);
  });

  it.each([
    ['zero', '0'],
    ['negative', '-10'],
    ['too precise', '10.999'],
    ['text', 'abc']
  ])('rejects %s amounts', async (_label, amount) => {
    const response = await request(app).post('/api/transactions').send(tx({ amount }));
    expect(response.status).toBe(422);
    expect(response.body.success).toBe(false);
  });

  it('rejects missing particulars and invalid dates', async () => {
    const noParticulars = await request(app)
      .post('/api/transactions')
      .send(tx({ particulars: '   ' }));
    expect(noParticulars.status).toBe(422);

    const invalidDate = await request(app)
      .post('/api/transactions')
      .send(tx({ transactionDate: '2026-02-31' }));
    expect(invalidDate.status).toBe(422);
  });

  it('allows negative available balances', async () => {
    await create({ transactionType: 'CASH_OUT', amount: '500.00' });
    const summary = await request(app)
      .get('/api/dashboard/summary')
      .query({ startDate: '2026-12-01', endDate: '2026-12-31' });
    expect(summary.body.data.availableBalance).toBe('-500.00');
  });
});

describe('filtering, sorting and pagination', () => {
  beforeEach(async () => {
    await create({ transactionDate: '2026-12-01', particulars: 'Alpha rent', amount: '1000.00' });
    await create({
      transactionType: 'CASH_OUT',
      transactionDate: '2026-12-02',
      particulars: 'Beta fuel',
      amount: '300.00',
      narration: 'Diesel'
    });
    await create({ transactionDate: '2026-12-03', particulars: 'Gamma sale', amount: '2000.00' });
  });

  it('filters by type, search and date range', async () => {
    const typeFiltered = await request(app)
      .get('/api/transactions')
      .query({ transactionType: 'CASH_OUT' });
    expect(typeFiltered.body.data).toHaveLength(1);
    expect(typeFiltered.body.meta.totals.cashOut).toBe('300.00');

    const searched = await request(app).get('/api/transactions').query({ search: 'gamma' });
    expect(searched.body.data).toHaveLength(1);

    const ranged = await request(app)
      .get('/api/transactions')
      .query({ startDate: '2026-12-02', endDate: '2026-12-02' });
    expect(ranged.body.data).toHaveLength(1);
    expect(ranged.body.data[0].particulars).toBe('Beta fuel');
  });

  it('sorts and paginates with totals across the filtered set', async () => {
    const listed = await request(app)
      .get('/api/transactions')
      .query({ sortBy: 'amount', sortOrder: 'desc', page: 1, limit: 2 });
    expect(listed.body.data).toHaveLength(2);
    expect(listed.body.data[0].amount).toBe('2000.00');
    expect(listed.body.meta.pagination.total).toBe(3);
    expect(listed.body.meta.pagination.totalPages).toBe(2);
    expect(listed.body.meta.totals.cashIn).toBe('3000.00');
    expect(listed.body.meta.totals.cashOut).toBe('300.00');
  });

  it('attaches running balances in chronological order', async () => {
    const listed = await request(app).get('/api/transactions').query({ limit: 10 });
    const byDate = [...listed.body.data].sort((a: any, b: any) => a.date.localeCompare(b.date));
    expect(byDate[0].runningBalance).toBe('1000.00');
    expect(byDate[1].runningBalance).toBe('700.00');
    expect(byDate[2].runningBalance).toBe('2700.00');
  });
});

describe('dashboard & historical balances', () => {
  beforeEach(async () => {
    await request(app).put('/api/settings').send({ openingBalance: '0.00', currency: 'INR' });
    await create({ transactionDate: '2026-12-01', amount: '10000.00', particulars: 'In 1' });
    await create({
      transactionType: 'CASH_OUT',
      transactionDate: '2026-12-02',
      amount: '2000.00',
      particulars: 'Out 1'
    });
    await create({ transactionDate: '2026-12-03', amount: '5000.00', particulars: 'In 2' });
    await create({
      transactionType: 'CASH_OUT',
      transactionDate: '2026-12-04',
      amount: '1000.00',
      particulars: 'Out 2'
    });
  });

  it('calculates period totals, opening and closing balances', async () => {
    const response = await request(app)
      .get('/api/dashboard/summary')
      .query({ startDate: '2026-12-02', endDate: '2026-12-03' });

    expect(response.body.data.period.cashIn).toBe('5000.00');
    expect(response.body.data.period.cashOut).toBe('2000.00');
    expect(response.body.data.period.netFlow).toBe('3000.00');
    expect(response.body.data.period.openingBalance).toBe('10000.00');
    expect(response.body.data.period.closingBalance).toBe('13000.00');
    expect(response.body.data.availableBalance).toBe('12000.00');
    expect(response.body.data.period.transactionCount).toBe(2);
  });

  it('returns the historical balance including all transactions on or before the date', async () => {
    const dec2 = await request(app)
      .get('/api/dashboard/historical-balance')
      .query({ date: '2026-12-02' });
    expect(dec2.body.data.closingBalance).toBe('8000.00');
    expect(dec2.body.data.transactionCount).toBe(2);

    const dec4 = await request(app)
      .get('/api/dashboard/historical-balance')
      .query({ date: '2026-12-04' });
    expect(dec4.body.data.closingBalance).toBe('12000.00');

    const before = await request(app)
      .get('/api/dashboard/historical-balance')
      .query({ date: '2026-11-30' });
    expect(before.body.data.closingBalance).toBe('0.00');
  });

  it('returns daily cash flow buckets and recent transactions', async () => {
    const flow = await request(app)
      .get('/api/dashboard/cash-flow')
      .query({ startDate: '2026-12-01', endDate: '2026-12-04' });
    expect(flow.body.data.granularity).toBe('day');
    expect(flow.body.data.points).toHaveLength(4);
    expect(flow.body.data.points[1].cashOut).toBe('2000.00');
    expect(flow.body.data.totals.net).toBe('12000.00');

    const recent = await request(app).get('/api/dashboard/recent-transactions').query({ limit: 2 });
    expect(recent.body.data).toHaveLength(2);
    expect(recent.body.data[0].date).toBe('2026-12-04');
  });

  it('recalculates totals after edit and delete', async () => {
    const listed = await request(app)
      .get('/api/transactions')
      .query({ transactionType: 'CASH_OUT', search: 'Out 1' });
    const item = listed.body.data[0];

    await request(app)
      .put(`/api/transactions/${item.id}`)
      .send({
        transactionType: 'CASH_OUT',
        transactionDate: '2026-12-02',
        particulars: 'Out 1',
        narration: null,
        amount: '2500.00'
      });

    let summary = await request(app)
      .get('/api/dashboard/summary')
      .query({ startDate: '2026-12-01', endDate: '2026-12-31' });
    expect(summary.body.data.period.cashOut).toBe('3500.00');
    expect(summary.body.data.availableBalance).toBe('11500.00');

    await request(app).delete(`/api/transactions/${item.id}`);
    summary = await request(app)
      .get('/api/dashboard/summary')
      .query({ startDate: '2026-12-01', endDate: '2026-12-31' });
    expect(summary.body.data.period.cashOut).toBe('1000.00');
    expect(summary.body.data.availableBalance).toBe('14000.00');
  });
});

describe('reports', () => {
  beforeEach(async () => {
    await request(app).put('/api/settings').send({ openingBalance: '5000.00', currency: 'INR' });
    await create({ transactionDate: '2026-11-10', amount: '2000.00', particulars: 'Sale' });
    await create({
      transactionType: 'CASH_OUT',
      transactionDate: '2026-11-15',
      amount: '500.00',
      particulars: 'Rent'
    });
    await create({ transactionDate: '2026-12-05', amount: '3000.00', particulars: 'Sale' });
    await create({
      transactionType: 'CASH_OUT',
      transactionDate: '2026-12-10',
      amount: '1500.00',
      particulars: 'Rent'
    });
  });

  it('computes a continuous monthly summary with closing balances', async () => {
    const response = await request(app)
      .get('/api/reports/monthly-summary')
      .query({ startDate: '2026-11-01', endDate: '2026-12-31' });
    expect(response.body.data.months).toHaveLength(2);
    expect(response.body.data.months[0].closingBalance).toBe('6500.00');
    expect(response.body.data.months[1].closingBalance).toBe('8000.00');
    expect(response.body.data.totals.netFlow).toBe('3000.00');
    expect(response.body.data.openingBalance).toBe('5000.00');
  });

  it('groups expenses by particulars', async () => {
    const response = await request(app)
      .get('/api/reports/expense-distribution')
      .query({ startDate: '2026-11-01', endDate: '2026-12-31' });
    expect(response.body.data.items[0].particular).toBe('Rent');
    expect(response.body.data.items[0].amount).toBe('2000.00');
    expect(response.body.data.total).toBe('2000.00');
  });

  it('returns monthly balance trend', async () => {
    const response = await request(app)
      .get('/api/reports/balance-trend')
      .query({ startDate: '2026-11-01', endDate: '2026-12-31' });
    expect(response.body.data.points).toHaveLength(2);
    expect(response.body.data.closingBalance).toBe('8000.00');
  });

  it('exports Excel and PDF reports for filtered records', async () => {
    const excel = await request(app)
      .get('/api/reports/export')
      .query({
        report: 'all',
        format: 'xlsx',
        startDate: '2026-12-01',
        endDate: '2026-12-31'
      })
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(excel.status).toBe(200);
    expect(excel.headers['content-type']).toContain('spreadsheetml');
    expect((excel.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    expect((excel.body as Buffer).length).toBeGreaterThan(1000);

    const pdf = await request(app)
      .get('/api/reports/export')
      .query({
        report: 'balance',
        format: 'pdf',
        startDate: '2026-11-01',
        endDate: '2026-12-31'
      })
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('exports monthly summary and cash-out workbooks', async () => {
    for (const report of ['monthly', 'cash-in', 'cash-out']) {
      const response = await request(app)
        .get('/api/reports/export')
        .query({ report, format: 'xlsx', startDate: '2026-11-01', endDate: '2026-12-31' })
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        });
      expect(response.status).toBe(200);
      expect((response.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    }
  });
});
