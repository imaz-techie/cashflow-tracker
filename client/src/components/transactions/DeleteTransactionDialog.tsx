import { toast } from 'react-hot-toast';
import { ApiError } from '../../lib/api';
import { useDeleteTransaction } from '../../lib/queries';
import { formatCurrency } from '../../lib/format';
import type { Transaction } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface DeleteTransactionDialogProps {
  transaction: Transaction | null;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteTransactionDialog({
  transaction,
  open,
  onClose,
  onDeleted
}: DeleteTransactionDialogProps) {
  const mutation = useDeleteTransaction();

  const handleDelete = async () => {
    if (!transaction) return;
    try {
      await mutation.mutateAsync(transaction.id);
      toast.success('Transaction deleted successfully.');
      onDeleted?.();
      onClose();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'Could not delete the transaction.'
      );
    }
  };

  return (
    <ConfirmDialog
      open={open && Boolean(transaction)}
      onClose={onClose}
      onConfirm={handleDelete}
      loading={mutation.isPending}
      title="Delete this transaction?"
      description={
        transaction
          ? `“${transaction.particulars}” for ${formatCurrency(transaction.amount)} will be permanently removed and your balances will be recalculated.`
          : ''
      }
      confirmLabel="Delete transaction"
      cancelLabel="Keep it"
    />
  );
}
