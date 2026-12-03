import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarRange, Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  PRESET_LABEL,
  formatRangeLabel,
  presetRange,
  todayInput,
  type DateRange,
  type RangePreset
} from '../../lib/dates';
import { useClickOutside } from '../../lib/hooks';
import { Button } from './Button';

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  presets: Array<{ key: RangePreset; label: string }>;
  className?: string;
  align?: 'left' | 'right';
}

export function DateRangeFilter({
  value,
  onChange,
  presets,
  className,
  align = 'right'
}: DateRangeFilterProps) {
  const [open, setOpen] = useState(false);
  const [customStart, setCustomStart] = useState(value.startDate);
  const [customEnd, setCustomEnd] = useState(value.endDate);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useClickOutside(containerRef, () => setOpen(false));

  useEffect(() => {
    if (open) {
      setCustomStart(value.startDate);
      setCustomEnd(value.endDate);
      setError('');
    }
  }, [open, value.startDate, value.endDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const choosePreset = (key: RangePreset) => {
    onChange(presetRange(key as Exclude<RangePreset, 'custom'>));
    setOpen(false);
  };

  const applyCustom = () => {
    if (!customStart || !customEnd) {
      setError('Choose both start and end dates.');
      return;
    }
    if (customStart > customEnd) {
      setError('The start date must be on or before the end date.');
      return;
    }
    onChange({ preset: 'custom', startDate: customStart, endDate: customEnd });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-medium text-ink shadow-sm transition',
          'hover:border-muted/30 hover:bg-elevated active:scale-[0.99]',
          open && 'border-brand-500/50 ring-2 ring-brand-500/10'
        )}
      >
        <CalendarRange className="h-4 w-4 text-brand-600 dark:text-brand-400" />
        <span className="hidden sm:inline">
          {value.preset === 'all' ? 'All time' : formatRangeLabel(value)}
        </span>
        <span className="sm:hidden">{PRESET_LABEL[value.preset]}</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 text-muted transition-transform', open && 'rotate-180')}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-label="Select date range"
            className={cn(
              'absolute z-50 mt-2 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-xl',
              align === 'right' ? 'right-0 left-auto' : 'left-0 right-auto',
              'max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[4.5rem] max-sm:mt-0 max-sm:w-auto'
            )}
          >
            <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Quick ranges
            </p>
            <div className="space-y-0.5">
              {presets.map((preset) => {
                const active = value.preset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => choosePreset(preset.key)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition',
                      active
                        ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300'
                        : 'text-ink hover:bg-elevated'
                    )}
                  >
                    {preset.label}
                    {active && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 space-y-2.5 border-t border-line p-2 pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Custom range
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-[10px] font-medium text-muted">
                  From
                  <input
                    type="date"
                    value={customStart}
                    max={customEnd || todayInput()}
                    onChange={(event) => {
                      setCustomStart(event.target.value);
                      setError('');
                    }}
                    className="h-9 w-full rounded-lg border border-line bg-canvas/60 px-2 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </label>
                <label className="space-y-1 text-[10px] font-medium text-muted">
                  To
                  <input
                    type="date"
                    value={customEnd}
                    min={customStart}
                    max={todayInput()}
                    onChange={(event) => {
                      setCustomEnd(event.target.value);
                      setError('');
                    }}
                    className="h-9 w-full rounded-lg border border-line bg-canvas/60 px-2 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </label>
              </div>
              {error && <p className="text-[10px] font-medium text-rose-500">{error}</p>}
              <Button size="sm" fullWidth onClick={applyCustom}>
                Apply range
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
