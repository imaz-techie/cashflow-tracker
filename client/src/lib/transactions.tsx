import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleDollarSign,
  Wallet
} from 'lucide-react';
import { formatCurrency } from './format';
import type { TransactionType } from '../types';

export const CASH_OUT_PARTICULARS = [
  'Porter Expenses',
  'Office Expenses',
  'Marketing Expenses'
] as const;

export const TRANSACTION_META: Record<
  TransactionType,
  {
    label: string;
    shortLabel: string;
    tone: 'green' | 'red';
    icon: typeof ArrowDownLeft;
    sign: string;
    textClass: string;
    bgClass: string;
  }
> = {
  CASH_IN: {
    label: 'Cash In',
    shortLabel: 'In',
    tone: 'green',
    icon: ArrowDownLeft,
    sign: '+',
    textClass: 'text-brand-600 dark:text-brand-400',
    bgClass: 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
  },
  CASH_OUT: {
    label: 'Cash Out',
    shortLabel: 'Out',
    tone: 'red',
    icon: ArrowUpRight,
    sign: '−',
    textClass: 'text-rose-600 dark:text-rose-400',
    bgClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
  }
};

export function signedAmount(transactionType: TransactionType, amount: string): string {
  return `${TRANSACTION_META[transactionType].sign}${formatCurrency(amount)}`;
}

export { CircleDollarSign, Wallet };
