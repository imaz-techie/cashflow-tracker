import type { ReactNode } from 'react';
import { CalendarDays, Clock, Hash, MessageSquare, Pencil, Trash2, Wallet } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { formatCurrency, formatSignedCurrency } from '../../lib/format';
import { formatDisplayDate } from '../../lib/dates';
import { TRANSACTION_META } from '../../lib/transactions';
import type { Transaction } from '../../types';

interface TransactionDetailsModalProps {
  open: boolean;
  onClose: () => void;
  transaction: Transaction | null;
  onEdit?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
  showRunningBalance?: boolean;
}

function DetailRow({
  icon,
  label,
  children
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted [&>svg]:h-3.5 [&>svg]:w-3.5">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
        <div className="mt-0.5 break-words text-sm font-medium text-ink">{children}</div>
      </div>
    </div>
  );
}

export function TransactionDetailsModal({
  open,
  onClose,
  transaction,
  onEdit,
  onDelete,
  showRunningBalance = false
}: TransactionDetailsModalProps) {
  if (!transaction) {
    return <Modal open={false} onClose={onClose}>{null}</Modal>;
  }

  const meta = TRANSACTION_META[transaction.transactionType];
  const Icon = meta.icon;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transaction details"
      description="A complete record of this cash movement."
      footer={
        <>
          {onDelete && (
            <Button
              variant="ghost"
              className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600 sm:mr-auto"
              onClick={() => onDelete(transaction)}
              icon={<Trash2 />}
            >
              Delete
            </Button>
          )}
          {onEdit && (
            <Button variant="secondary" onClick={() => onEdit(transaction)} icon={<Pencil />}>
              Edit
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className={`relative overflow-hidden rounded-2xl p-5 ${meta.bgClass}`}>
        <div className="absolute -right-6 -top-8 opacity-10">
          <Icon className="h-28 w-28" strokeWidth={1} />
        </div>
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20">
              <Icon className="h-4 w-4" />
            </span>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          <p className="mt-3 font-display text-3xl font-semibold tracking-tight">
            {meta.sign}
            {formatCurrency(transaction.amount)}
          </p>
          {showRunningBalance && transaction.runningBalance && (
            <p className="mt-1 text-xs font-medium opacity-80">
              Balance after transaction: {formatSignedCurrency(transaction.runningBalance)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 divide-y divide-line">
        <DetailRow icon={<CalendarDays />} label="Date">
          {formatDisplayDate(transaction.date)}
        </DetailRow>
        <DetailRow icon={<Hash />} label="Particulars">
          {transaction.particulars}
        </DetailRow>
        {transaction.transactionType === 'CASH_OUT' && (
          <DetailRow icon={<Hash />} label="GCN Number">
            {transaction.gcnNumber || (
              <span className="font-normal text-muted">No GCN number added</span>
            )}
          </DetailRow>
        )}
        <DetailRow icon={<MessageSquare />} label="Narration">
          {transaction.narration || <span className="font-normal text-muted">No narration added</span>}
        </DetailRow>
        {showRunningBalance && transaction.runningBalance && (
          <DetailRow icon={<Wallet />} label="Running balance">
            <span
              className={
                Number(transaction.runningBalance) < 0 ? 'text-rose-500' : 'text-brand-600 dark:text-brand-400'
              }
            >
              {formatSignedCurrency(transaction.runningBalance)}
            </span>
          </DetailRow>
        )}
        <DetailRow icon={<Clock />} label="Recorded">
          <span className="text-xs font-normal text-muted">
            {transaction.createdAt
              ? new Date(transaction.createdAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short'
                })
              : '—'}
            {transaction.updatedAt &&
              transaction.createdAt &&
              transaction.updatedAt !== transaction.createdAt && (
                <span className="block">
                  Updated{' '}
                  {new Date(transaction.updatedAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </span>
              )}
          </span>
        </DetailRow>
        <DetailRow icon={<Hash />} label="Transaction ID">
          <span className="break-all font-mono text-[11px] font-normal text-muted">
            {transaction.id}
          </span>
        </DetailRow>
      </div>
    </Modal>
  );
}
