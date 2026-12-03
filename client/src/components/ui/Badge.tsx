import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Tone = 'green' | 'red' | 'neutral' | 'amber' | 'blue';

const tones: Record<Tone, string> = {
  green: 'bg-brand-500/10 text-brand-700 dark:text-brand-300 ring-brand-500/20',
  red: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-rose-500/20',
  neutral: 'bg-elevated text-muted ring-line',
  amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-amber-500/20',
  blue: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 ring-sky-500/20'
};

interface BadgeProps {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  dot?: boolean;
}

export function Badge({ children, tone = 'neutral', className, dot = false }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        tones[tone],
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
