import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { TRANSACTION_META } from '../../lib/transactions';
import type { TransactionType } from '../../types';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (type: TransactionType) => void;
}

const OPTIONS: TransactionType[] = ['CASH_IN', 'CASH_OUT'];

const DESCRIPTIONS: Record<TransactionType, string> = {
  CASH_IN: 'Money received — sales, client payments, deposits.',
  CASH_OUT: 'Money spent — rent, purchases, bills and expenses.'
};

export function QuickAddModal({ open, onClose, onSelect }: QuickAddModalProps) {
  useEffect(() => {
    if (!open) return;
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="What would you like to record?"
      description="Choose a transaction type to open the quick entry form."
      size="md"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((type, index) => {
          const meta = TRANSACTION_META[type];
          const Icon = meta.icon;
          return (
            <motion.button
              key={type}
              type="button"
              onClick={() => onSelect(type)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 + index * 0.06, duration: 0.22 }}
              className="group relative overflow-hidden rounded-2xl border border-line bg-canvas/50 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-500/30 hover:shadow-card"
            >
              <div
                className={`absolute -right-6 -top-8 opacity-[0.07] transition-transform duration-300 group-hover:scale-110 ${
                  type === 'CASH_IN' ? 'text-brand-500' : 'text-rose-500'
                }`}
              >
                <Icon className="h-28 w-28" strokeWidth={1} />
              </div>
              <div className="relative">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.bgClass}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-4 font-display text-base font-semibold text-ink">{meta.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{DESCRIPTIONS[type]}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                  Continue
                  <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </Modal>
  );
}
