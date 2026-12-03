import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarSearch,
  Download,
  Plus,
  ReceiptText,
  TrendingUp,
  Wallet,
  Landmark,
  Hash
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { DateRangeFilter } from '../components/ui/DateRangeFilter';
import { StatCard } from '../components/dashboard/StatCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StatSkeleton, ChartSkeleton, Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { QueryError } from '../components/ui/QueryError';
import { CashFlowBarChart } from '../components/charts/CashFlowBarChart';
import { CashFlowAreaChart } from '../components/charts/CashFlowAreaChart';
import { ChartLegend } from '../components/charts/ChartLegend';
import { useChartTheme } from '../components/charts/chartTheme';
import { QuickAddModal } from '../components/transactions/QuickAddModal';
import { TransactionFormModal } from '../components/transactions/TransactionFormModal';
import { TransactionDetailsModal } from '../components/transactions/TransactionDetailsModal';
import { DeleteTransactionDialog } from '../components/transactions/DeleteTransactionDialog';
import { ExportDialog } from '../components/reports/ExportDialog';
import {
  DASHBOARD_PRESETS,
  defaultDashboardRange,
  formatDisplayDate,
  formatMonth,
  formatRangeLabel,
  todayInput,
  type DateRange
} from '../lib/dates';
import { formatCurrency, formatNumber, formatSignedCurrency } from '../lib/format';
import { TRANSACTION_META } from '../lib/transactions';
import {
  useCashFlow,
  useDashboardSummary,
  useHistoricalBalance,
  useMonthlySummary,
  useRecentTransactions
} from '../lib/queries';
import type { Transaction, TransactionType } from '../types';

export function DashboardPage() {
  const [range, setRange] = useState<DateRange>(() => defaultDashboardRange());
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState<TransactionType>('CASH_IN');
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [viewing, setViewing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const [asOfDate, setAsOfDate] = useState(todayInput());
  const [submittedAsOf, setSubmittedAsOf] = useState(todayInput());

  const summaryQuery = useDashboardSummary(range.startDate, range.endDate);
  const flowQuery = useCashFlow(range.startDate, range.endDate);
  const recentQuery = useRecentTransactions(7);
  const monthlyQuery = useMonthlySummary(range.startDate, range.endDate);
  const historicalQuery = useHistoricalBalance(submittedAsOf);

  const theme = useChartTheme();
  const summary = summaryQuery.data;
  const months = monthlyQuery.data?.months ?? [];
  const visibleMonths = [...months].slice(-4).reverse();

  const openForm = (type: TransactionType, transaction: Transaction | null = null) => {
    setFormType(transaction?.transactionType ?? type);
    setEditing(transaction);
    setViewing(null);
    setFormOpen(true);
  };

  const recentItems = recentQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        subtitle="A clear view of your cash position, movement and recent activity."
        actions={
          <>
            <DateRangeFilter
              value={range}
              onChange={setRange}
              presets={DASHBOARD_PRESETS}
              className="min-w-0 flex-1 sm:flex-none"
            />
            <Button
              variant="secondary"
              size="icon"
              onClick={() => setExportOpen(true)}
              aria-label="Export report"
              title="Export report"
              className="shrink-0"
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              onClick={() => setQuickAddOpen(true)}
              icon={<Plus />}
              size="icon"
              className="shrink-0 sm:hidden"
              aria-label="Quick add"
            />
            <Button
              onClick={() => setQuickAddOpen(true)}
              icon={<Plus />}
              size="md"
              className="hidden shrink-0 sm:inline-flex"
            >
              Quick add
            </Button>
          </>
        }
      />

      {summaryQuery.isError ? (
        <Card>
          <QueryError
            message={summaryQuery.error instanceof Error ? summaryQuery.error.message : undefined}
            onRetry={() => summaryQuery.refetch()}
          />
        </Card>
      ) : summaryQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <StatSkeleton key={index} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            index={0}
            title="Total cash in"
            value={summary?.period.cashIn ?? '0'}
            icon={ArrowDownLeft}
            tone="green"
            badge={<Badge tone="green">Period</Badge>}
            hint={
              <span>
                All time <span className="font-medium text-ink">{formatCurrency(summary?.allTime.cashIn ?? 0)}</span>
              </span>
            }
          />
          <StatCard
            index={1}
            title="Total cash out"
            value={summary?.period.cashOut ?? '0'}
            icon={ArrowUpRight}
            tone="red"
            badge={<Badge tone="red">Period</Badge>}
            hint={
              <span>
                All time <span className="font-medium text-ink">{formatCurrency(summary?.allTime.cashOut ?? 0)}</span>
              </span>
            }
          />
          <StatCard
            index={2}
            title="Available balance"
            value={summary?.availableBalance ?? '0'}
            icon={Wallet}
            tone="blue"
            badge={<Badge tone="blue">All time</Badge>}
            negative={Number(summary?.availableBalance ?? 0) < 0}
            hint={
              <span>
                Opening balance{' '}
                <span className="font-medium text-ink">{formatCurrency(summary?.openingBalance ?? 0)}</span>
              </span>
            }
          />
          <StatCard
            index={3}
            title="Total transactions"
            value={String(summary?.period.transactionCount ?? 0)}
            valueIsCount
            icon={Hash}
            tone="amber"
            badge={<Badge tone="amber">Period</Badge>}
            hint={
              <span>
                All time{' '}
                <span className="font-medium text-ink">{formatNumber(summary?.allTime.transactionCount ?? 0)}</span>
              </span>
            }
          />
        </div>
      )}

      {/* Balance overview — clearly separates all-time balance from period movement */}
      {summary && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
        >
          <Card className="relative overflow-hidden border-brand-500/15 bg-gradient-to-br from-brand-500/[0.10] via-surface to-brand-300/[0.08]">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/15 blur-3xl" />
            <CardBody className="relative">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="green" dot>
                      Live balance
                    </Badge>
                    <span className="text-[11px] text-muted">Opening balance + all cash in − all cash out</span>
                  </div>
                  <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    Available balance · all time
                  </p>
                  <p
                    className={`mt-1 font-display text-3xl font-semibold tracking-tight sm:text-[34px] ${
                      Number(summary.availableBalance) < 0 ? 'text-rose-500' : 'text-ink'
                    }`}
                  >
                    <AnimatedNumber value={summary.availableBalance} />
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => openForm('CASH_IN')} icon={<ArrowDownLeft />}>
                      Add Cash In
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openForm('CASH_OUT')}
                      icon={<ArrowUpRight />}
                      className="text-rose-500 hover:border-rose-500/30 hover:text-rose-600"
                    >
                      Add Cash Out
                    </Button>
                  </div>
                </div>

                <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:w-[440px]">
                  <div className="rounded-xl border border-line/80 bg-surface/80 p-3">
                    <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                      Opening
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink numeric">
                      {formatCurrency(summary.period.openingBalance)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">Before period</p>
                  </div>
                  <div className="rounded-xl border border-line/80 bg-surface/80 p-3">
                    <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                      Period net
                    </p>
                    <p
                      className={`mt-1 text-sm font-semibold numeric ${
                        Number(summary.period.netFlow) < 0 ? 'text-rose-500' : 'text-brand-600 dark:text-brand-400'
                      }`}
                    >
                      {formatSignedCurrency(summary.period.netFlow)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">{formatRangeLabel(range)}</p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-brand-500/20 bg-brand-500/[0.06] p-3 sm:col-span-1">
                    <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                      Closing
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink numeric">
                      {formatCurrency(summary.period.closingBalance)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">As of {formatDisplayDate(range.endDate)}</p>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </motion.div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardBody>
            <CardHeader
              title="Cash in vs cash out"
              subtitle={
                flowQuery.data?.granularity === 'month'
                  ? 'Monthly comparison for the selected period'
                  : 'Daily comparison for the selected period'
              }
              action={
                <ChartLegend
                  items={[
                    { label: 'Cash in', color: theme.brand },
                    { label: 'Cash out', color: theme.rose }
                  ]}
                />
              }
            />
            <div className="mt-4">
              {flowQuery.isLoading ? (
                <ChartSkeleton />
              ) : flowQuery.isError ? (
                <QueryError
                  compact
                  message="Could not load cash flow."
                  onRetry={() => flowQuery.refetch()}
                />
              ) : (
                <CashFlowBarChart
                  points={flowQuery.data?.points ?? []}
                  granularity={flowQuery.data?.granularity ?? 'day'}
                />
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <CardHeader
              title="Cash flow trend"
              subtitle="How money moved over time"
              action={
                <ChartLegend
                  items={[
                    { label: 'Inflow', color: theme.teal },
                    { label: 'Outflow', color: theme.rose }
                  ]}
                />
              }
            />
            <div className="mt-4">
              {flowQuery.isLoading ? (
                <ChartSkeleton />
              ) : flowQuery.isError ? (
                <QueryError
                  compact
                  message="Could not load the trend."
                  onRetry={() => flowQuery.refetch()}
                />
              ) : (
                <CashFlowAreaChart
                  points={flowQuery.data?.points ?? []}
                  granularity={flowQuery.data?.granularity ?? 'day'}
                />
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardBody className="p-0">
            <div className="flex items-center justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
              <CardHeader
                title="Recent transactions"
                subtitle="Your latest cash movements across all dates"
              />
              <Link
                to="/transactions"
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-brand-600 transition hover:text-brand-700 dark:text-brand-400"
              >
                View all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {recentQuery.isLoading ? (
              <div className="space-y-1 px-5 pb-5">
                {[0, 1, 2, 3, 4].map((index) => (
                  <div key={index} className="flex items-center gap-3 py-2.5">
                    <Skeleton className="h-9 w-9 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-40" />
                      <Skeleton className="h-2.5 w-24" />
                    </div>
                    <Skeleton className="h-3.5 w-24" />
                  </div>
                ))}
              </div>
            ) : recentQuery.isError ? (
              <QueryError compact onRetry={() => recentQuery.refetch()} />
            ) : recentItems.length === 0 ? (
              <EmptyState
                compact
                icon={<ReceiptText />}
                title="No transactions yet"
                description="Add your first cash in or cash out to see it here."
                action={
                  <Button size="sm" onClick={() => setQuickAddOpen(true)} icon={<Plus />}>
                    Add transaction
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-line">
                {recentItems.map((transaction, index) => {
                  const meta = TRANSACTION_META[transaction.transactionType];
                  const Icon = meta.icon;
                  return (
                    <motion.button
                      key={transaction.id}
                      type="button"
                      onClick={() => setViewing(transaction)}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(index * 0.03, 0.2) }}
                      className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-elevated/60 sm:px-6"
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.bgClass}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink">{transaction.particulars}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {formatDisplayDate(transaction.date)} · {meta.label}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`text-[13px] font-semibold numeric ${meta.textClass}`}>
                          {meta.sign}
                          {formatCurrency(transaction.amount)}
                        </p>
                        {transaction.runningBalance && (
                          <p className="mt-0.5 text-[10px] text-muted numeric">
                            Bal {formatSignedCurrency(transaction.runningBalance)}
                          </p>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardBody>
              <CardHeader
                title="Monthly summary"
                subtitle={formatRangeLabel(range)}
                action={
                  <Link
                    to="/reports"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                  >
                    Reports
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                }
              />
              {monthlyQuery.isLoading ? (
                <div className="mt-4 space-y-3">
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : monthlyQuery.isError ? (
                <QueryError compact onRetry={() => monthlyQuery.refetch()} />
              ) : visibleMonths.length === 0 ? (
                <p className="mt-4 text-xs text-muted">No months in this range.</p>
              ) : (
                <>
                  <div className="mt-4 space-y-2">
                    {visibleMonths.map((month) => (
                      <div
                        key={month.month}
                        className="flex items-center justify-between rounded-xl border border-line/80 bg-canvas/40 px-3 py-2.5"
                      >
                        <div>
                          <p className="text-[11px] font-semibold text-ink">{formatMonth(month.month)}</p>
                          <p className="text-[10px] text-muted">
                            {formatNumber(month.transactionCount)} transactions
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={`text-[11px] font-semibold numeric ${
                              Number(month.netFlow) < 0 ? 'text-rose-500' : 'text-brand-600 dark:text-brand-400'
                            }`}
                          >
                            {formatSignedCurrency(month.netFlow)}
                          </p>
                          <p className="text-[10px] text-muted numeric">
                            Bal {formatCurrency(month.closingBalance)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-[11px] text-muted">Closing balance</span>
                    <span className="text-sm font-semibold text-ink numeric">
                      {formatCurrency(monthlyQuery.data?.closingBalance ?? 0)}
                    </span>
                  </div>
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <CardHeader
                title="Balance as of a date"
                subtitle="Opening balance + every transaction on or before that date."
              />
              <form
                className="mt-4 flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (asOfDate) setSubmittedAsOf(asOfDate);
                }}
              >
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="as-of-date"
                    className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted"
                  >
                    As of
                  </label>
                  <input
                    id="as-of-date"
                    type="date"
                    value={asOfDate}
                    max={todayInput()}
                    onChange={(event) => setAsOfDate(event.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-canvas/60 px-2.5 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary" icon={<CalendarSearch />}>
                  Check
                </Button>
              </form>

              {historicalQuery.isLoading ? (
                <Skeleton className="mt-4 h-20 w-full rounded-xl" />
              ) : historicalQuery.isError ? (
                <QueryError compact onRetry={() => historicalQuery.refetch()} />
              ) : historicalQuery.data ? (
                <div className="mt-4 rounded-xl border border-brand-500/15 bg-brand-500/[0.05] p-4">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                    Closing balance · {formatDisplayDate(historicalQuery.data.asOfDate)}
                  </p>
                  <p
                    className={`mt-1 font-display text-2xl font-semibold tracking-tight ${
                      historicalQuery.data.isNegative ? 'text-rose-500' : 'text-ink'
                    }`}
                  >
                    {formatCurrency(historicalQuery.data.closingBalance)}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Cash in</span>
                      <span className="font-semibold text-brand-600 dark:text-brand-400 numeric">
                        {formatCurrency(historicalQuery.data.cashIn)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Cash out</span>
                      <span className="font-semibold text-rose-500 numeric">
                        {formatCurrency(historicalQuery.data.cashOut)}
                      </span>
                    </div>
                    <div className="col-span-2 border-t border-brand-500/10 pt-2 text-muted">
                      {formatNumber(historicalQuery.data.transactionCount)} transactions · opening{' '}
                      {formatCurrency(historicalQuery.data.openingBalance)}
                    </div>
                  </div>
                </div>
              ) : null}
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-line bg-surface/60 px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-muted">
            <Landmark className="h-4 w-4" />
          </div>
          <p className="text-xs text-muted">
            Dashboard values are calculated live from your PostgreSQL transactions — never stored
            or hardcoded.
          </p>
        </div>
        <Link
          to="/reports"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Explore analytics
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSelect={(type) => {
          setQuickAddOpen(false);
          window.setTimeout(() => openForm(type), 120);
        }}
      />
      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        transaction={editing}
        initialType={formType}
      />
      <TransactionDetailsModal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        transaction={viewing}
        onEdit={(transaction) => openForm(transaction.transactionType, transaction)}
        onDelete={(transaction) => {
          setViewing(null);
          setDeleting(transaction);
        }}
      />
      <DeleteTransactionDialog
        transaction={deleting}
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
      />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} range={range} />
    </div>
  );
}
