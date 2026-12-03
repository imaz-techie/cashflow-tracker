import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Hash, IndianRupee, MessageSquareText, Tag } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ApiError } from '../../lib/api';
import { useCreateTransaction, useUpdateTransaction } from '../../lib/queries';
import { todayInput } from '../../lib/dates';
import type { Transaction, TransactionType } from '../../types';
import { cn } from '../../lib/cn';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Input';
import { CASH_OUT_PARTICULARS, TRANSACTION_META } from '../../lib/transactions';

interface TransactionFormModalProps {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  initialType?: TransactionType;
  lockType?: boolean;
  onSaved?: (transaction: Transaction) => void;
}

interface FormState {
  transactionType: TransactionType;
  transactionDate: string;
  particulars: string;
  narration: string;
  gcnNumber: string;
  amount: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

function validate(values: FormState, allowedCashOutParticulars: readonly string[]): FormErrors {
  const errors: FormErrors = {};

  if (!values.transactionDate) {
    errors.transactionDate = 'Date is required.';
  }
  if (!values.particulars.trim()) {
    errors.particulars = 'Particulars is required.';
  } else if (values.particulars.trim().length > 255) {
    errors.particulars = 'Particulars must be 255 characters or fewer.';
  } else if (
    values.transactionType === 'CASH_OUT' &&
    !allowedCashOutParticulars.includes(values.particulars.trim())
  ) {
    errors.particulars = 'Select Porter Expenses, Office Expenses, or Marketing Expenses.';
  }
  if (values.narration.length > 2000) {
    errors.narration = 'Narration must be 2000 characters or fewer.';
  }
  if (values.gcnNumber.trim().length > 100) {
    errors.gcnNumber = 'GCN Number must be 100 characters or fewer.';
  }
  if (!values.amount.trim()) {
    errors.amount = 'Amount is required.';
  } else if (!/^\d+(\.\d{1,2})?$/.test(values.amount.trim())) {
    errors.amount = 'Enter a valid amount with up to 2 decimals.';
  } else {
    const numeric = Number(values.amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      errors.amount = 'Amount must be greater than zero.';
    } else if (numeric > 9_999_999_999_999.99) {
      errors.amount = 'Amount is too large.';
    }
  }

  return errors;
}

function initialFormState(
  transaction: Transaction | null | undefined,
  initialType: TransactionType
): FormState {
  return {
    transactionType: transaction?.transactionType ?? initialType,
    transactionDate: transaction?.date ?? todayInput(),
    particulars: transaction?.particulars ?? '',
    narration: transaction?.narration ?? '',
    gcnNumber: transaction?.gcnNumber ?? '',
    amount: transaction?.amount ?? ''
  };
}

export function TransactionFormModal({
  open,
  onClose,
  transaction,
  initialType = 'CASH_IN',
  lockType = false,
  onSaved
}: TransactionFormModalProps) {
  const isEdit = Boolean(transaction);
  const [values, setValues] = useState<FormState>(() =>
    initialFormState(transaction, initialType)
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');

  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const isPending = createMutation.isPending || updateMutation.isPending;

  // The wrapper stays mounted between opens, so reset whenever it opens.
  useEffect(() => {
    if (!open) return;
    setValues(initialFormState(transaction, initialType));
    setErrors({});
    setSubmitError('');
  }, [open, transaction, initialType]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setSubmitError('');
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setValues((previous) => {
      const nextParticulars =
        nextType === 'CASH_OUT' &&
        previous.particulars &&
        !(CASH_OUT_PARTICULARS as readonly string[]).includes(previous.particulars)
          ? ''
          : previous.particulars;
      return {
        ...previous,
        transactionType: nextType,
        particulars: nextParticulars,
        gcnNumber: nextType === 'CASH_OUT' ? previous.gcnNumber : ''
      };
    });
    setErrors((previous) => ({
      ...previous,
      transactionType: undefined,
      particulars: undefined,
      gcnNumber: undefined
    }));
    setSubmitError('');
  };

  const cashOutOptions = useMemo(() => {
    const options: string[] = [...CASH_OUT_PARTICULARS];
    if (
      values.transactionType === 'CASH_OUT' &&
      values.particulars &&
      !options.includes(values.particulars)
    ) {
      options.unshift(values.particulars);
    }
    return options;
  }, [values.particulars, values.transactionType]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isPending) return;

    const nextErrors = validate(values, cashOutOptions);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error('Please fix the highlighted fields.');
      return;
    }

    const payload = {
      transactionType: values.transactionType,
      transactionDate: values.transactionDate,
      particulars: values.particulars.trim(),
      narration: values.narration.trim() || null,
      gcnNumber:
        values.transactionType === 'CASH_OUT' ? values.gcnNumber.trim() || null : null,
      amount: values.amount.trim()
    };

    try {
      const saved =
        isEdit && transaction
          ? await updateMutation.mutateAsync({ id: transaction.id, payload })
          : await createMutation.mutateAsync(payload);
      toast.success(
        `${TRANSACTION_META[saved.transactionType].label} ${
          isEdit ? 'updated' : 'added'
        } successfully.`
      );
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not save the transaction. Please try again.';
      setSubmitError(message);
      toast.error(message);
    }
  };

  const type = values.transactionType;
  const meta = TRANSACTION_META[type];
  const isCashOut = type === 'CASH_OUT';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${meta.label.toLowerCase()} transaction` : 'Add transaction'}
      description={
        isEdit
          ? 'Update the details below. Balances recalculate automatically.'
          : 'Record money coming in or going out of your cash balance.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="transaction-form"
            loading={isPending}
            variant="primary"
          >
            {isEdit ? 'Save changes' : `Add ${meta.label.toLowerCase()}`}
          </Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!lockType && (
          <div>
            <p className="mb-1.5 text-xs font-medium text-ink">Transaction type</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-canvas/50 p-1">
              {(['CASH_IN', 'CASH_OUT'] as TransactionType[]).map((option) => {
                const optionMeta = TRANSACTION_META[option];
                const active = type === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleTypeChange(option)}
                    className={cn(
                      'flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition',
                      active
                        ? option === 'CASH_IN'
                          ? 'bg-brand-500 text-white shadow-sm'
                          : 'bg-rose-500 text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    )}
                  >
                    <optionMeta.icon className="h-3.5 w-3.5" />
                    {optionMeta.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Date"
            type="date"
            required
            value={values.transactionDate}
            onChange={(event) => setField('transactionDate', event.target.value)}
            error={errors.transactionDate}
            icon={<CalendarDays />}
          />
          <Input
            label="Amount"
            required
            inputMode="decimal"
            placeholder="0.00"
            value={values.amount}
            prefixNode={<IndianRupee className="h-3.5 w-3.5" />}
            onChange={(event) => {
              const next = event.target.value.replace(/[^\d.]/g, '');
              setField('amount', next);
            }}
            error={errors.amount}
            hint="Greater than zero, up to 2 decimals."
          />
        </div>

        {isCashOut ? (
          <Select
            label="Particulars"
            required
            value={values.particulars}
            onChange={(event) => setField('particulars', event.target.value)}
            error={errors.particulars}
          >
            <option value="" disabled>
              Select particulars
            </option>
            {cashOutOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            label="Particulars"
            required
            maxLength={255}
            placeholder="e.g. Client payment, Office rent"
            value={values.particulars}
            onChange={(event) => setField('particulars', event.target.value)}
            error={errors.particulars}
            icon={<Tag />}
          />
        )}

        {isCashOut && (
          <Input
            label="GCN Number"
            maxLength={100}
            placeholder="e.g. GCN-12345"
            value={values.gcnNumber}
            onChange={(event) => setField('gcnNumber', event.target.value)}
            error={errors.gcnNumber}
            icon={<Hash />}
          />
        )}

        <Textarea
          label="Narration"
          placeholder="Optional notes about this transaction"
          value={values.narration}
          maxLength={2000}
          onChange={(event) => setField('narration', event.target.value)}
          error={errors.narration}
        />

        {submitError && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {submitError}
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl bg-canvas/60 px-3.5 py-2.5 text-[11px] text-muted">
          <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
          Saving this will immediately recalculate your available balance.
        </div>
      </form>
    </Modal>
  );
}
