import type {
  BalanceTrend,
  CashFlowSeries,
  DashboardSummary,
  ExpenseDistribution,
  ExportParams,
  HistoricalBalance,
  ListMeta,
  MonthlySummary,
  Settings,
  Transaction,
  TransactionQuery,
  TransactionTotals
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 0, code = 'NETWORK_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: unknown;
  error?: { message: string; code?: string; details?: unknown };
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as Envelope<unknown>;
    return new ApiError(
      body.error?.message || `Request failed with status ${response.status}`,
      response.status,
      body.error?.code || 'API_ERROR',
      body.error?.details
    );
  } catch {
    return new ApiError(`Request failed with status ${response.status}`, response.status);
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: ListMeta }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {})
      }
    });
  } catch {
    throw new ApiError(
      'Cannot reach the server. Check your connection and make sure the API is running.',
      0,
      'NETWORK_ERROR'
    );
  }

  if (!response.ok) throw await parseError(response);

  const body = (await response.json()) as Envelope<T>;
  if (!body.success) {
    throw new ApiError(body.error?.message || 'Unexpected API response', response.status);
  }
  return { data: body.data, meta: body.meta as ListMeta | undefined };
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

export interface TransactionPayload {
  transactionType: 'CASH_IN' | 'CASH_OUT';
  transactionDate: string;
  particulars: string;
  narration?: string | null;
  gcnNumber?: string | null;
  amount: string;
}

export const api = {
  listTransactions: (query: TransactionQuery) =>
    request<Transaction[]>(
      `/transactions${toQuery({
        transactionType: query.transactionType,
        startDate: query.startDate,
        endDate: query.endDate,
        search: query.search,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page,
        limit: query.limit
      })}`
    ),

  getTransaction: async (id: string) =>
    (await request<Transaction>(`/transactions/${id}`)).data,

  createTransaction: async (payload: TransactionPayload) =>
    (
      await request<Transaction>('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
    ).data,

  updateTransaction: async (id: string, payload: TransactionPayload) =>
    (
      await request<Transaction>(`/transactions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      })
    ).data,

  deleteTransaction: async (id: string) =>
    (
      await request<{ deleted: boolean }>(`/transactions/${id}`, {
        method: 'DELETE'
      })
    ).data,

  dashboardSummary: async (startDate: string, endDate: string) =>
    (
      await request<DashboardSummary>(
        `/dashboard/summary${toQuery({ startDate, endDate })}`
      )
    ).data,

  cashFlow: async (startDate: string, endDate: string, granularity?: 'day' | 'month') =>
    (
      await request<CashFlowSeries>(
        `/dashboard/cash-flow${toQuery({ startDate, endDate, granularity })}`
      )
    ).data,

  recentTransactions: async (limit = 7) =>
    (await request<Transaction[]>(`/dashboard/recent-transactions?limit=${limit}`)).data,

  historicalBalance: async (date: string) =>
    (await request<HistoricalBalance>(`/dashboard/historical-balance${toQuery({ date })}`)).data,

  monthlySummary: async (startDate: string, endDate: string) =>
    (
      await request<MonthlySummary>(
        `/reports/monthly-summary${toQuery({ startDate, endDate })}`
      )
    ).data,

  expenseDistribution: async (startDate: string, endDate: string) =>
    (
      await request<ExpenseDistribution>(
        `/reports/expense-distribution${toQuery({ startDate, endDate })}`
      )
    ).data,

  balanceTrend: async (startDate: string, endDate: string) =>
    (
      await request<BalanceTrend>(
        `/reports/balance-trend${toQuery({ startDate, endDate })}`
      )
    ).data,

  getSettings: async () => (await request<Settings>('/settings')).data,

  updateSettings: async (payload: { openingBalance: string; currency: string }) =>
    (
      await request<Settings>('/settings', {
        method: 'PUT',
        body: JSON.stringify(payload)
      })
    ).data,

  downloadReport: async (params: ExportParams): Promise<string> => {
    const query = toQuery({
      report: params.report,
      format: params.format,
      startDate: params.startDate,
      endDate: params.endDate
    });

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/reports/export${query}`);
    } catch {
      throw new ApiError('Cannot reach the server to generate the report.', 0, 'NETWORK_ERROR');
    }

    if (!response.ok) throw await parseError(response);

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const filename =
      match?.[1] ||
      `cashflow-${params.report}-${params.startDate}-to-${params.endDate}.${params.format}`;

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return filename;
  }
};

/** Shared summary calculations for optimistic UI hints (display only). */
export function sumTotals(items: Transaction[]): TransactionTotals {
  const cashIn = items
    .filter((item) => item.transactionType === 'CASH_IN')
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const cashOut = items
    .filter((item) => item.transactionType === 'CASH_OUT')
    .reduce((sum, item) => sum + Number(item.amount), 0);
  return {
    cashIn: cashIn.toFixed(2),
    cashOut: cashOut.toFixed(2),
    net: (cashIn - cashOut).toFixed(2),
    count: items.length
  };
}
