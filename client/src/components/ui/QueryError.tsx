import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface QueryErrorProps {
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function QueryError({ message, onRetry, compact = false }: QueryErrorProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8' : 'py-14'
      }`}
      role="alert"
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
        <AlertCircle className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-ink">Could not load data</p>
      <p className="mt-1 max-w-xs text-xs text-muted">
        {message || 'There was a problem connecting to the server.'}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} icon={<RefreshCw />} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
