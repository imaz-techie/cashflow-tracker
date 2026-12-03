import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type TransactionPayload } from './api';
import type { TransactionQuery } from '../types';

export const queryKeys = {
  settings: ['settings'] as const,
  transactions: (params: TransactionQuery) => ['transactions', params] as const,
  dashboardSummary: (start: string, end: string) => ['dashboard', 'summary', start, end] as const,
  cashFlow: (start: string, end: string) => ['dashboard', 'cash-flow', start, end] as const,
  recentTransactions: (limit: number) => ['dashboard', 'recent', limit] as const,
  historicalBalance: (date: string) => ['dashboard', 'historical', date] as const,
  monthlySummary: (start: string, end: string) => ['reports', 'monthly', start, end] as const,
  expenseDistribution: (start: string, end: string) =>
    ['reports', 'expenses', start, end] as const,
  balanceTrend: (start: string, end: string) => ['reports', 'trend', start, end] as const
};

/** Every mutation invalidates financial queries so totals always come from the DB. */
export function useInvalidateFinancials() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => {
        const root = query.queryKey[0];
        return ['transactions', 'dashboard', 'reports', 'settings'].includes(String(root));
      }
    });
}

export function useSettings() {
  return useQuery({ queryKey: queryKeys.settings, queryFn: api.getSettings });
}

export function useUpdateSettings() {
  const invalidate = useInvalidateFinancials();
  return useMutation({
    mutationFn: api.updateSettings,
    onSuccess: invalidate
  });
}

export function useTransactions(params: TransactionQuery) {
  return useQuery({
    queryKey: queryKeys.transactions(params),
    queryFn: () => api.listTransactions(params),
    placeholderData: keepPreviousData
  });
}

export function useCreateTransaction() {
  const invalidate = useInvalidateFinancials();
  return useMutation({
    mutationFn: (payload: TransactionPayload) => api.createTransaction(payload),
    onSuccess: invalidate
  });
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateFinancials();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TransactionPayload }) =>
      api.updateTransaction(id, payload),
    onSuccess: invalidate
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinancials();
  return useMutation({
    mutationFn: (id: string) => api.deleteTransaction(id),
    onSuccess: invalidate
  });
}

export function useDashboardSummary(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.dashboardSummary(start, end),
    queryFn: () => api.dashboardSummary(start, end),
    placeholderData: keepPreviousData
  });
}

export function useCashFlow(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.cashFlow(start, end),
    queryFn: () => api.cashFlow(start, end),
    placeholderData: keepPreviousData
  });
}

export function useRecentTransactions(limit = 7) {
  return useQuery({
    queryKey: queryKeys.recentTransactions(limit),
    queryFn: () => api.recentTransactions(limit)
  });
}

export function useHistoricalBalance(date: string | null) {
  return useQuery({
    queryKey: queryKeys.historicalBalance(date ?? 'none'),
    queryFn: () => api.historicalBalance(date as string),
    enabled: Boolean(date)
  });
}

export function useMonthlySummary(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.monthlySummary(start, end),
    queryFn: () => api.monthlySummary(start, end),
    placeholderData: keepPreviousData
  });
}

export function useExpenseDistribution(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.expenseDistribution(start, end),
    queryFn: () => api.expenseDistribution(start, end),
    placeholderData: keepPreviousData
  });
}

export function useBalanceTrend(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.balanceTrend(start, end),
    queryFn: () => api.balanceTrend(start, end),
    placeholderData: keepPreviousData
  });
}
