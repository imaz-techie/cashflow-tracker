import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Hash,
  Plus,
  Search,
  TrendingUp,
  Wallet,
  X
} from 'lucide-react';
import { PageHeader } from '../ui/PageHeader';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Badge } from '../ui/Badge';
import { DateRangeFilter } from '../ui/DateRangeFilter';
import { Pagination } from '../ui/Pagination';
import { QueryError } from '../ui/QueryError';
import { StatSkeleton } from '../ui/Skeleton';
import { StatCard } from '../dashboard/StatCard';
import { TransactionTable } from './TransactionTable';
import { TransactionFormModal } from './TransactionFormModal';
import { TransactionDetailsModal } from './TransactionDetailsModal';
import { DeleteTransactionDialog } from './DeleteTransactionDialog';
import { ExportDialog } from '../reports/ExportDialog';
import {
  HISTORY_PRESETS,
  PRESET_LABEL,
  formatDisplayDate,
  presetRange,
  type DateRange
} from '../../lib/dates';
import { useDebouncedValue } from '../../lib/hooks';
import { useHistoricalBalance, useTransactions } from '../../lib/queries';
import { formatCurrency, formatNumber, formatSignedCurrency } from '../../lib/format';
import type { ExportReportType, Transaction, TransactionType } from '../../types';
import { cn } from '../../lib/cn';

export type WorkspaceMode = 'cash-in' | 'cash-out' | 'all';

interface WorkspaceConfig {
  title: string;
  eyebrow: string;
  subtitle: string;
  listTitle: string;
  addLabel: string;
  type: TransactionType;
  exportReport: ExportReportType;
}

const CONFIG: Record<WorkspaceMode, WorkspaceConfig> = {
  'cash-in': {
    title: 'Cash In',
    eyebrow: 'Money received',
    subtitle: 'Every rupee that came in, with live running balances and period totals.',
    listTitle: 'Cash in records',
    addLabel: 'Add cash in',
    type: 'CASH_IN',
    exportReport: 'cash-in'
  },
  'cash-out': {
    title: 'Cash Out',
    eyebrow: 'Money spent',
    subtitle: 'Track every payment and expense with accurate, transaction-level balances.',
    listTitle: 'Cash out records',
    addLabel: 'Add cash out',
    type: 'CASH_OUT',
    exportReport: 'cash-out'
  },
  all: {
    title: 'Transaction history',
    eyebrow: 'Complete ledger',
    subtitle:
      'The full chronological record of your cash movements, including running balances.',
    listTitle: 'All transactions',
    addLabel: 'Add transaction',
    type: 'CASH_IN',
    exportReport: 'all'
  }
};

type SortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'date-desc', label: 'Newest first' },
  { value: 'date-asc', label: 'Oldest first' },
  { value: 'amount-desc', label: 'Highest amount' },
  { value: 'amount-asc', label: 'Lowest amount' }
];

const PAGE_SIZE = 10;

function sortParams(sort: SortKey): {
  sortBy: 'date' | 'amount';
  sortOrder: 'asc' | 'desc';
} {
  switch (sort) {
    case 'date-asc':
      return { sortBy: 'date', sortOrder: 'asc' };
    case 'amount-desc':
      return { sortBy: 'amount', sortOrder: 'desc' };
    case 'amount-asc':
      return { sortBy: 'amount', sortOrder: 'asc' };
    default:
      return { sortBy: 'date', sortOrder: 'desc' };
  }
}

export function TransactionWorkspace({ mode }: { mode: WorkspaceMode }) {
  const config = CONFIG[mode];

  const [range, setRange] = useState<DateRange>(() => presetRange('all'));
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [sort, setSort] = useState<SortKey>('date-desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [viewing, setViewing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const queryParams = useMemo(() => {
    const { sortBy, sortOrder } = sortParams(sort);
    return {
      transactionType:
        mode === 'all'
          ? typeFilter === 'ALL'
            ? undefined
            : typeFilter
          : config.type,
      startDate: range.startDate,
      endDate: range.endDate,
      search: debouncedSearch.trim() || undefined,
      sortBy,
      sortOrder,
      page,
      limit: PAGE_SIZE
    } as const;
  }, [mode, typeFilter, config.type, range.startDate, range.endDate, debouncedSearch, sort, page]);

  const query = useTransactions(queryParams);
  const closingQuery = useHistoricalBalance(range.endDate);

  const items = query.data?.data ?? [];
  const meta = query.data?.meta;
  const totals = meta?.totals;
  const pagination = meta?.pagination;

  useEffect(() => {
    setPage(1);
  }, [range.startDate, range.endDate, debouncedSearch, typeFilter, sort]);

  useEffect(() => {
    if (pagination && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [pagination, page]);

  const count = totals?.count ?? 0;
  const average = (value: string | undefined) => {
    const numeric = Number(value ?? 0);
    return count > 0 ? (numeric / count).toFixed(2) : '0.00';
  };

  const activeFilters =
    Boolean(debouncedSearch.trim()) ||
    range.preset !== 'all' ||
    (mode === 'all' && typeFilter !== 'ALL');

  const resetFilters = () => {
    setSearch('');
    setRange(presetRange('all'));
    setTypeFilter('ALL');
    setSort('date-desc');
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (transaction: Transaction) => {
    setViewing(null);
    setEditing(transaction);
    setFormOpen(true);
  };

  const stats = (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {mode === 'cash-in' ? (
        <>
          <StatCard
            index={0}
            title="Total received"
            value={totals?.cashIn ?? '0'}
            icon={ArrowDownLeft}
            tone="green"
            badge={<Badge tone="green">Filtered</Badge>}
            hint={<>Across {formatNumber(count)} matching records</>}
          />
          <StatCard
            index={1}
            title="Transactions"
            value={String(count)}
            valueIsCount
            icon={Hash}
            tone="amber"
            hint={<>{PRESET_LABEL[range.preset]} · {formatDisplayDate(range.endDate)}</>}
          />
          <StatCard
            index={2}
            title="Average receipt"
            value={average(totals?.cashIn)}
            icon={TrendingUp}
            tone="blue"
            hint="Average cash in per transaction"
          />
        </>
      ) : mode === 'cash-out' ? (
        <>
          <StatCard
            index={0}
            title="Total spent"
            value={totals?.cashOut ?? '0'}
            icon={ArrowUpRight}
            tone="red"
            badge={<Badge tone="red">Filtered</Badge>}
            hint={<>Across {formatNumber(count)} matching records</>}
          />
          <StatCard
            index={1}
            title="Transactions"
            value={String(count)}
            valueIsCount
            icon={Hash}
            tone="amber"
            hint={<>{PRESET_LABEL[range.preset]} · {formatDisplayDate(range.endDate)}</>}
          />
          <StatCard
            index={2}
            title="Average expense"
            value={average(totals?.cashOut)}
            icon={TrendingUp}
            tone="blue"
            hint="Average cash out per transaction"
          />
        </>
      ) : (
        <>
          <StatCard
            index={0}
            title="Cash in"
            value={totals?.cashIn ?? '0'}
            icon={ArrowDownLeft}
            tone="green"
            badge={<Badge tone="green">Filtered</Badge>}
            hint={<>Across {formatNumber(count)} matching records</>}
          />
          <StatCard
            index={1}
            title="Cash out"
            value={totals?.cashOut ?? '0'}
            icon={ArrowUpRight}
            tone="red"
            badge={<Badge tone="red">Filtered</Badge>}
            hint="Money spent in this view"
          />
          <StatCard
            index={2}
            title="Net movement"
            value={totals?.net ?? '0'}
            icon={ArrowLeftRight}
            tone="amber"
            negative={Number(totals?.net ?? 0) < 0}
            hint="Cash in minus cash out"
          />
        </>
      )}

      <StatCard
        index={3}
        title="Closing balance"
        value={closingQuery.data?.closingBalance ?? '0'}
        icon={Wallet}
        tone="blue"
        negative={closingQuery.data?.isNegative}
        badge={<Badge tone="blue">As of date</Badge>}
        hint={
          <>
            {formatDisplayDate(range.endDate)} · opening{' '}
            {formatCurrency(closingQuery.data?.openingBalance ?? 0)}
          </>
        }
      />
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <>
            <DateRangeFilter
              value={range}
              onChange={setRange}
              presets={HISTORY_PRESETS}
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
            <Button onClick={openCreate} icon={<Plus />} className="shrink-0 sm:hidden" size="icon" aria-label={config.addLabel} />
            <Button onClick={openCreate} icon={<Plus />} className="hidden shrink-0 sm:inline-flex">
              {config.addLabel}
            </Button>
          </>
        }
      />

      {query.isError ? (
        <Card>
          <QueryError
            message={query.error instanceof Error ? query.error.message : undefined}
            onRetry={() => query.refetch()}
          />
        </Card>
      ) : query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <StatSkeleton key={index} />
          ))}
        </div>
      ) : (
        stats
      )}

      <Card>
        <CardBody className="p-3.5 sm:p-4">
          <div className="flex flex-col gap-3">
            <Input
              icon={<Search />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search particulars, narration or GCN…"
              aria-label="Search transactions"
              containerClassName="w-full"
              className="h-10 sm:h-9"
            />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {mode === 'all' && (
                <div
                  className="flex h-10 w-full shrink-0 rounded-xl border border-line bg-canvas/50 p-0.5 sm:h-9 sm:w-auto"
                  role="group"
                  aria-label="Filter by transaction type"
                >
                  {(
                    [
                      { value: 'ALL', label: 'All' },
                      { value: 'CASH_IN', label: 'Cash in' },
                      { value: 'CASH_OUT', label: 'Cash out' }
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTypeFilter(option.value)}
                      className={cn(
                        'flex-1 rounded-[10px] px-3 text-[11px] font-semibold transition sm:flex-none',
                        typeFilter === option.value
                          ? 'bg-surface text-ink shadow-sm ring-1 ring-line'
                          : 'text-muted hover:text-ink'
                      )}
                      aria-pressed={typeFilter === option.value}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}

              <Select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                aria-label="Sort transactions"
                containerClassName="w-full sm:w-[168px]"
                className="h-10 sm:h-9"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>

              {activeFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  icon={<X />}
                  className="h-10 shrink-0 sm:h-9"
                  fullWidth
                >
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <CardHeader
            title={config.listTitle}
            subtitle={
              pagination
                ? `${formatNumber(pagination.total)} record${
                    pagination.total === 1 ? '' : 's'
                  } · page ${pagination.page} of ${pagination.totalPages}`
                : 'Loading records…'
            }
          />
          <div className="flex shrink-0 items-center gap-2">
            {totals && (
              <span className="hidden text-[11px] text-muted md:inline">
                Net{' '}
                <span
                  className={cn(
                    'font-semibold numeric',
                    Number(totals.net) < 0
                      ? 'text-rose-500'
                      : 'text-brand-600 dark:text-brand-400'
                  )}
                >
                  {formatSignedCurrency(totals.net)}
                </span>
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={openCreate}
              icon={<Plus />}
              className="hidden sm:inline-flex"
            >
              {config.addLabel}
            </Button>
          </div>
        </div>

        {query.isError ? (
          <QueryError compact onRetry={() => query.refetch()} />
        ) : (
          <TransactionTable
            items={items}
            loading={query.isFetching}
            showType={mode === 'all'}
            showBalance
            onView={setViewing}
            onEdit={openEdit}
            onDelete={setDeleting}
            emptyTitle={
              activeFilters ? 'No matching transactions' : `No ${config.title.toLowerCase()} yet`
            }
            emptyDescription={
              activeFilters
                ? 'Try widening the date range or clearing the search filters.'
                : mode === 'cash-in'
                  ? 'Record money received and it will appear here instantly.'
                  : mode === 'cash-out'
                    ? 'Record an expense and it will appear here instantly.'
                    : 'Add your first cash in or cash out to build your ledger.'
            }
            emptyAction={
              activeFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters} icon={<X />}>
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" onClick={openCreate} icon={<Plus />}>
                  {config.addLabel}
                </Button>
              )
            }
          />
        )}

        {pagination && pagination.total > 0 && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={PAGE_SIZE}
            onPageChange={setPage}
          />
        )}
      </Card>

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        transaction={editing}
        initialType={
          mode === 'all'
            ? typeFilter === 'CASH_OUT'
              ? 'CASH_OUT'
              : 'CASH_IN'
            : config.type
        }
        lockType={mode !== 'all'}
      />
      <TransactionDetailsModal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        transaction={viewing}
        showRunningBalance
        onEdit={openEdit}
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
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        range={range}
        defaultReport={config.exportReport}
      />
    </div>
  );
}
