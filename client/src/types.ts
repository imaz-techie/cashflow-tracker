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

export interface TransactionTotals {
  cashIn: string;
  cashOut: string;
  net: string;
  count: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListMeta {
  pagination: Pagination;
  totals: TransactionTotals;
}

export interface TransactionQuery {
  transactionType?: TransactionType;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: 'date' | 'amount' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface Settings {
  id: string;
  openingBalance: string;
  currency: string;
  createdAt: string | null;
  updatedAt: string | null;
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

export interface HistoricalBalance {
  asOfDate: string;
  cashIn: string;
  cashOut: string;
  openingBalance: string;
  closingBalance: string;
  transactionCount: number;
  isNegative: boolean;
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

export interface ExpenseDistributionItem {
  particular: string;
  amount: string;
  percentage: number;
  transactionCount: number;
}

export interface ExpenseDistribution {
  items: ExpenseDistributionItem[];
  total: string;
}

export interface BalanceTrend {
  points: Array<{ month: string; closingBalance: string; netFlow: string }>;
  openingBalance: string;
  closingBalance: string;
}

export type ExportReportType = 'cash-in' | 'cash-out' | 'all' | 'monthly' | 'balance';
export type ExportFormat = 'xlsx' | 'pdf';

export interface ExportParams {
  report: ExportReportType;
  format: ExportFormat;
  startDate: string;
  endDate: string;
}
