import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Info,
  Table2,
  Wallet
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { DateRangeFilter } from '../components/ui/DateRangeFilter';
import { QueryError } from '../components/ui/QueryError';
import { ChartSkeleton, StatSkeleton } from '../components/ui/Skeleton';
import { StatCard } from '../components/dashboard/StatCard';
import { CashFlowBarChart } from '../components/charts/CashFlowBarChart';
import { BalanceLineChart } from '../components/charts/BalanceLineChart';
import { ExpenseDonut } from '../components/charts/ExpenseDonut';
import { NetFlowChart } from '../components/charts/NetFlowChart';
import { ChartLegend } from '../components/charts/ChartLegend';
import { useChartTheme } from '../components/charts/chartTheme';
import { ExportDialog } from '../components/reports/ExportDialog';
import {
  REPORT_PRESETS,
  defaultReportRange,
  formatDisplayDate,
  formatMonth,
  formatRangeLabel,
  type DateRange
} from '../lib/dates';
import { formatCurrency, formatNumber, formatSignedCurrency } from '../lib/format';
import {
  useBalanceTrend,
  useCashFlow,
  useExpenseDistribution,
  useMonthlySummary
} from '../lib/queries';
import type { ExportReportType } from '../types';
import { cn } from '../lib/cn';

export function ReportsPage() {
  const [range, setRange] = useState<DateRange>(() => defaultReportRange());
  const [exportOpen, setExportOpen] = useState(false);
  const [exportReport, setExportReport] = useState<ExportReportType>('all');

  const openExport = (report: ExportReportType = 'all') => {
    setExportReport(report);
    setExportOpen(true);
  };

  const monthlyQuery = useMonthlySummary(range.startDate, range.endDate);
  const flowQuery = useCashFlow(range.startDate, range.endDate);
  const distributionQuery = useExpenseDistribution(range.startDate, range.endDate);
  const trendQuery = useBalanceTrend(range.startDate, range.endDate);

  const theme = useChartTheme();
  const summary = monthlyQuery.data;
  const months = summary?.months ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Insights"
        title="Reports & Analytics"
        subtitle="Understand where your cash comes from, where it goes and how your balance evolves."
        actions={
          <>
            <DateRangeFilter
              value={range}
              onChange={setRange}
              presets={REPORT_PRESETS}
              className="min-w-0 flex-1 sm:flex-none"
            />
            <Button
              variant="secondary"
              size="icon"
              onClick={() => openExport('all')}
              icon={<Download />}
              className="shrink-0 sm:hidden"
              aria-label="Export"
            />
            <Button
              variant="secondary"
              onClick={() => openExport('all')}
              icon={<Download />}
              className="hidden shrink-0 sm:inline-flex"
            >
              Export
            </Button>
          </>
        }
      />

      {monthlyQuery.isError ? (
        <Card>
          <QueryError
            message={monthlyQuery.error instanceof Error ? monthlyQuery.error.message : undefined}
            onRetry={() => monthlyQuery.refetch()}
          />
        </Card>
      ) : monthlyQuery.isLoading ? (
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
            value={summary?.totals.cashIn ?? '0'}
            icon={ArrowDownLeft}
            tone="green"
            badge={<Badge tone="green">{formatRangeLabel(range)}</Badge>}
            hint={<>{formatNumber(summary?.totals.transactionCount ?? 0)} transactions in period</>}
          />
          <StatCard
            index={1}
            title="Total cash out"
            value={summary?.totals.cashOut ?? '0'}
            icon={ArrowUpRight}
            tone="red"
            badge={<Badge tone="red">Expenses</Badge>}
            hint="All recorded outgoing cash"
          />
          <StatCard
            index={2}
            title="Net cash flow"
            value={summary?.totals.netFlow ?? '0'}
            icon={ArrowLeftRight}
            tone="amber"
            negative={Number(summary?.totals.netFlow ?? 0) < 0}
            hint="Cash in minus cash out"
          />
          <StatCard
            index={3}
            title="Closing balance"
            value={summary?.closingBalance ?? '0'}
            icon={Wallet}
            tone="blue"
            negative={Number(summary?.closingBalance ?? 0) < 0}
            badge={<Badge tone="blue">As of date</Badge>}
            hint={
              <>
                {formatDisplayDate(range.endDate)} · opening{' '}
                {formatCurrency(summary?.openingBalance ?? 0)}
              </>
            }
          />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardBody>
            <CardHeader
              title="Cash in vs cash out"
              subtitle={
                flowQuery.data?.granularity === 'month'
                  ? 'Month-wise comparison across the selected period'
                  : 'Day-wise comparison across the selected period'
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
            <div className="mt-5">
              {flowQuery.isLoading ? (
                <ChartSkeleton height={300} />
              ) : flowQuery.isError ? (
                <QueryError compact message="Could not load cash flow." onRetry={() => flowQuery.refetch()} />
              ) : (
                <CashFlowBarChart
                  points={flowQuery.data?.points ?? []}
                  granularity={flowQuery.data?.granularity ?? 'month'}
                  height={300}
                />
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <CardHeader
              title="Balance trend"
              subtitle="Closing balance at the end of each month"
              action={
                <ChartLegend items={[{ label: 'Closing balance', color: theme.brand }]} />
              }
            />
            <div className="mt-5">
              {trendQuery.isLoading ? (
                <ChartSkeleton height={300} />
              ) : trendQuery.isError ? (
                <QueryError
                  compact
                  message="Could not load the balance trend."
                  onRetry={() => trendQuery.refetch()}
                />
              ) : (
                <BalanceLineChart points={trendQuery.data?.points ?? []} height={300} />
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardBody>
            <CardHeader
              title="Expense distribution"
              subtitle="Where your cash out went, by particulars"
            />
            <div className="mt-5">
              {distributionQuery.isLoading ? (
                <ChartSkeleton height={260} />
              ) : distributionQuery.isError ? (
                <QueryError
                  compact
                  message="Could not load the expense breakdown."
                  onRetry={() => distributionQuery.refetch()}
                />
              ) : (
                <ExpenseDonut
                  items={distributionQuery.data?.items ?? []}
                  total={distributionQuery.data?.total ?? '0'}
                  height={230}
                />
              )}
            </div>
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardBody>
            <CardHeader
              title="Monthly net flow"
              subtitle="Positive months build your balance; negative months draw it down"
              action={
                <ChartLegend
                  items={[
                    { label: 'Surplus', color: theme.brand },
                    { label: 'Deficit', color: theme.rose }
                  ]}
                />
              }
            />
            <div className="mt-5">
              {monthlyQuery.isLoading ? (
                <ChartSkeleton height={260} />
              ) : monthlyQuery.isError ? (
                <QueryError
                  compact
                  message="Could not load the monthly movement."
                  onRetry={() => monthlyQuery.refetch()}
                />
              ) : (
                <NetFlowChart points={months} height={260} />
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <CardHeader
            title="Monthly summary"
            subtitle={`Opening balance, month-wise movement and closing balances for ${formatRangeLabel(range)}`}
          />
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-lg bg-brand-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-brand-700 dark:text-brand-300 sm:flex">
              <Table2 className="h-3.5 w-3.5" />
              Live from transactions
            </div>
            <Button variant="secondary" size="sm" onClick={() => openExport('monthly')} icon={<Download />}>
              Export summary
            </Button>
          </div>
        </div>

        {/* Mobile month cards */}
        <div className="divide-y divide-line md:hidden">
          {monthlyQuery.isLoading ? (
            <p className="px-4 py-8 text-center text-xs text-muted">Loading monthly summary…</p>
          ) : monthlyQuery.isError ? (
            <p className="px-4 py-8 text-center text-xs text-rose-500">
              Could not load the monthly summary.
            </p>
          ) : months.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">No months in this range.</p>
          ) : (
            months.map((month) => (
              <div key={month.month} className="space-y-3 px-4 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-ink">{formatMonth(month.month)}</p>
                  <p className="text-[11px] text-muted">
                    {formatNumber(month.transactionCount)} records
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-line bg-canvas/40 p-2.5">
                    <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                      Cash in
                    </p>
                    <p className="mt-1 text-xs font-semibold text-brand-600 numeric dark:text-brand-400">
                      {formatCurrency(month.cashIn)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas/40 p-2.5">
                    <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                      Cash out
                    </p>
                    <p className="mt-1 text-xs font-semibold text-rose-500 numeric">
                      {formatCurrency(month.cashOut)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas/40 p-2.5">
                    <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                      Net flow
                    </p>
                    <p
                      className={cn(
                        'mt-1 text-xs font-semibold numeric',
                        Number(month.netFlow) < 0
                          ? 'text-rose-500'
                          : 'text-brand-600 dark:text-brand-400'
                      )}
                    >
                      {formatSignedCurrency(month.netFlow)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas/40 p-2.5">
                    <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                      Closing
                    </p>
                    <p
                      className={cn(
                        'mt-1 text-xs font-semibold numeric',
                        Number(month.closingBalance) < 0 ? 'text-rose-500' : 'text-ink'
                      )}
                    >
                      {formatCurrency(month.closingBalance)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
          {summary && (
            <div className="space-y-2 bg-canvas/40 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                Period total
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink">
                <span>Net {formatSignedCurrency(summary.totals.netFlow)}</span>
                <span className="numeric">{formatCurrency(summary.closingBalance)} closing</span>
              </div>
            </div>
          )}
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-y border-line bg-canvas/40 text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="px-5 py-3 font-semibold sm:px-6">Month</th>
                <th className="px-3 py-3 text-right font-semibold">Cash in</th>
                <th className="px-3 py-3 text-right font-semibold">Cash out</th>
                <th className="px-3 py-3 text-right font-semibold">Net flow</th>
                <th className="px-3 py-3 text-right font-semibold">Closing balance</th>
                <th className="px-5 py-3 text-right font-semibold sm:px-6">Records</th>
              </tr>
            </thead>
            <tbody>
              {monthlyQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-xs text-muted">
                    Loading monthly summary…
                  </td>
                </tr>
              ) : monthlyQuery.isError ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-xs text-rose-500">
                    Could not load the monthly summary.
                  </td>
                </tr>
              ) : (
                months.map((month) => (
                  <tr
                    key={month.month}
                    className="border-b border-line/70 transition-colors hover:bg-elevated/60"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-ink sm:px-6">
                      {formatMonth(month.month)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-xs font-medium text-brand-600 numeric dark:text-brand-400">
                      {formatCurrency(month.cashIn)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-xs font-medium text-rose-500 numeric">
                      {formatCurrency(month.cashOut)}
                    </td>
                    <td
                      className={cn(
                        'whitespace-nowrap px-3 py-3.5 text-right text-xs font-semibold numeric',
                        Number(month.netFlow) < 0
                          ? 'text-rose-500'
                          : 'text-brand-600 dark:text-brand-400'
                      )}
                    >
                      {formatSignedCurrency(month.netFlow)}
                    </td>
                    <td
                      className={cn(
                        'whitespace-nowrap px-3 py-3.5 text-right text-xs font-semibold numeric',
                        Number(month.closingBalance) < 0 ? 'text-rose-500' : 'text-ink'
                      )}
                    >
                      {formatCurrency(month.closingBalance)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-muted numeric sm:px-6">
                      {formatNumber(month.transactionCount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {summary && (
              <tfoot>
                <tr className="bg-canvas/40 text-xs font-semibold text-ink">
                  <td className="px-5 py-3.5 sm:px-6">Total</td>
                  <td className="px-3 py-3.5 text-right numeric">{formatCurrency(summary.totals.cashIn)}</td>
                  <td className="px-3 py-3.5 text-right numeric">{formatCurrency(summary.totals.cashOut)}</td>
                  <td
                    className={cn(
                      'px-3 py-3.5 text-right numeric',
                      Number(summary.totals.netFlow) < 0
                        ? 'text-rose-500'
                        : 'text-brand-600 dark:text-brand-400'
                    )}
                  >
                    {formatSignedCurrency(summary.totals.netFlow)}
                  </td>
                  <td className="px-3 py-3.5 text-right numeric">
                    {formatCurrency(summary.closingBalance)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-muted numeric sm:px-6">
                    {formatNumber(summary.totals.transactionCount)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-line bg-surface/60 px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-muted">
            <Info className="h-4 w-4" />
          </div>
          <p className="text-xs text-muted">
            Every report is calculated from your live PostgreSQL records — never from cached
            totals.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => openExport('all')} icon={<Download />}>
          Export report
        </Button>
      </div>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        range={range}
        defaultReport={exportReport}
      />
    </div>
  );
}
