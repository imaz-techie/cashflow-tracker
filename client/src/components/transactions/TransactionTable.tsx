import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Eye, Plus, ReceiptText, Trash2, Pencil } from 'lucide-react';
import type { Transaction } from '../../types';
import { formatCurrency, formatSignedCurrency } from '../../lib/format';
import { formatDisplayDate } from '../../lib/dates';
import { TRANSACTION_META } from '../../lib/transactions';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { TableSkeleton } from '../ui/Skeleton';
import { cn } from '../../lib/cn';

interface TransactionTableProps {
  items: Transaction[];
  loading?: boolean;
  showType?: boolean;
  showBalance?: boolean;
  onView: (transaction: Transaction) => void;
  onEdit?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

function TypeCell({ transaction }: { transaction: Transaction }) {
  const meta = TRANSACTION_META[transaction.transactionType];
  const Icon = meta.icon;
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          meta.bgClass
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      {meta.label}
    </div>
  );
}

export function TransactionTable({
  items,
  loading = false,
  showType = true,
  showBalance = false,
  onView,
  onEdit,
  onDelete,
  emptyTitle = 'No transactions yet',
  emptyDescription = 'Transactions you add will appear here with live running balances.',
  emptyAction
}: TransactionTableProps) {
  if (loading && items.length === 0) return <TableSkeleton />;

  if (!loading && items.length === 0) {
    return (
      <EmptyState
        icon={<ReceiptText />}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-[10px] uppercase tracking-[0.12em] text-muted">
              <th className="px-5 py-3 font-semibold">Date</th>
              {showType && <th className="px-3 py-3 font-semibold">Type</th>}
              <th className="px-3 py-3 font-semibold">Particulars</th>
              <th className="hidden px-3 py-3 font-semibold lg:table-cell">Narration</th>
              <th className="px-3 py-3 text-right font-semibold">Amount</th>
              {showBalance && <th className="px-3 py-3 text-right font-semibold">Balance</th>}
              <th className="px-5 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((transaction, index) => {
              const meta = TRANSACTION_META[transaction.transactionType];
              return (
                <motion.tr
                  key={transaction.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.025, 0.2) }}
                  onClick={() => onView(transaction)}
                  className="group cursor-pointer border-b border-line/70 transition-colors last:border-0 hover:bg-elevated/60"
                >
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                    {formatDisplayDate(transaction.date)}
                  </td>
                  {showType && (
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs font-medium">
                      <TypeCell transaction={transaction} />
                    </td>
                  )}
                  <td className="max-w-[220px] px-3 py-3.5">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {transaction.particulars}
                    </p>
                    <p className="truncate text-[11px] text-muted md:hidden">
                      {transaction.narration || '—'}
                    </p>
                  </td>
                  <td className="hidden max-w-[240px] px-3 py-3.5 lg:table-cell">
                    <p className="truncate text-xs text-muted">
                      {transaction.narration || <span className="text-muted/50">—</span>}
                    </p>
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-3 py-3.5 text-right text-[13px] font-semibold numeric',
                      meta.textClass
                    )}
                  >
                    {meta.sign}
                    {formatCurrency(transaction.amount)}
                  </td>
                  {showBalance && (
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-xs font-medium text-ink numeric">
                      {transaction.runningBalance
                        ? formatSignedCurrency(transaction.runningBalance)
                        : '—'}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <div className="flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onView(transaction);
                        }}
                        className="rounded-lg p-1.5 text-muted opacity-70 transition hover:bg-brand-500/10 hover:text-brand-600 group-hover:opacity-100"
                        aria-label={`View ${transaction.particulars}`}
                        title="View"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {onEdit && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEdit(transaction);
                          }}
                          className="rounded-lg p-1.5 text-muted opacity-70 transition hover:bg-sky-500/10 hover:text-sky-600 group-hover:opacity-100"
                          aria-label={`Edit ${transaction.particulars}`}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(transaction);
                          }}
                          className="rounded-lg p-1.5 text-muted opacity-70 transition hover:bg-rose-500/10 hover:text-rose-600 group-hover:opacity-100"
                          aria-label={`Delete ${transaction.particulars}`}
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="divide-y divide-line md:hidden">
        {items.map((transaction, index) => {
          const meta = TRANSACTION_META[transaction.transactionType];
          const Icon = meta.icon;
          return (
            <motion.div
              key={transaction.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.2) }}
              className="flex items-start gap-3 px-4 py-3.5"
              onClick={() => onView(transaction)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onView(transaction);
                }
              }}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  meta.bgClass
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {transaction.particulars}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {formatDisplayDate(transaction.date)}
                      {showType ? ` · ${meta.label}` : ''}
                      {transaction.gcnNumber ? ` · GCN ${transaction.gcnNumber}` : ''}
                    </p>
                  </div>
                  <p className={cn('shrink-0 text-[13px] font-semibold numeric', meta.textClass)}>
                    {meta.sign}
                    {formatCurrency(transaction.amount)}
                  </p>
                </div>
                {showBalance && transaction.runningBalance && (
                  <p className="mt-0.5 text-[10px] text-muted">
                    Balance {formatSignedCurrency(transaction.runningBalance)}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onView(transaction);
                    }}
                    className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-ink"
                    aria-label="View transaction"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  {onEdit && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(transaction);
                      }}
                      className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-sky-500"
                      aria-label="Edit transaction"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(transaction);
                      }}
                      className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-rose-500"
                      aria-label="Delete transaction"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {loading && items.length > 0 && (
        <div className="flex items-center justify-center gap-2 border-t border-line py-2 text-[11px] text-muted">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
          Updating…
        </div>
      )}
    </>
  );
}

export function AddTransactionButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-600"
    >
      <Plus className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

export { Badge };
