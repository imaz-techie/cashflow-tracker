import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { formatNumber } from '../../lib/format';
import { cn } from '../../lib/cn';

type Tone = 'green' | 'red' | 'blue' | 'amber';

const toneStyles: Record<
  Tone,
  { icon: string; orb: string; value: string; ring: string }
> = {
  green: {
    icon: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
    orb: 'bg-brand-500/10',
    value: 'text-ink',
    ring: 'ring-brand-500/15'
  },
  red: {
    icon: 'bg-rose-500/10 text-rose-500',
    orb: 'bg-rose-500/10',
    value: 'text-ink',
    ring: 'ring-rose-500/15'
  },
  blue: {
    icon: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    orb: 'bg-sky-500/10',
    value: 'text-ink',
    ring: 'ring-sky-500/15'
  },
  amber: {
    icon: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    orb: 'bg-amber-500/10',
    value: 'text-ink',
    ring: 'ring-amber-500/15'
  }
};

interface StatCardProps {
  title: string;
  value: string;
  valueIsCount?: boolean;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  index?: number;
  badge?: ReactNode;
  negative?: boolean;
}

export function StatCard({
  title,
  value,
  valueIsCount = false,
  hint,
  icon: Icon,
  tone = 'green',
  index = 0,
  badge,
  negative = false
}: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className={cn(
        'surface-card group relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover',
        styles.ring
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl transition-transform duration-500 group-hover:scale-125',
          styles.orb
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl', styles.icon)}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
        </div>
        {badge}
      </div>
      <div className="relative mt-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">{title}</p>
        <p
          className={cn(
            'mt-1.5 break-words font-display text-[22px] font-semibold leading-tight tracking-tight sm:text-[26px]',
            negative ? 'text-rose-500' : styles.value
          )}
        >
          {valueIsCount ? (
            <AnimatedNumber value={value} format={(latest) => formatNumber(Math.round(latest))} />
          ) : (
            <AnimatedNumber value={value} />
          )}
        </p>
        {hint && <div className="mt-2 text-[11px] text-muted">{hint}</div>}
      </div>
    </motion.div>
  );
}
