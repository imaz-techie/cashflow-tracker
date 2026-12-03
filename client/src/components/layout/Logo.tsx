import { Wallet } from 'lucide-react';
import { cn } from '../../lib/cn';

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 text-white shadow-glow">
        <Wallet className="h-[18px] w-[18px]" strokeWidth={2.2} />
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/20" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <p className="font-display text-[17px] font-bold tracking-tight text-ink">CashFlow</p>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
            Finance tracker
          </p>
        </div>
      )}
    </div>
  );
}
