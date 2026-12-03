import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { Check, Menu, Moon, Palette, Plus, Sun } from 'lucide-react';
import { Button } from '../ui/Button';
import { useTheme } from '../../providers/ThemeProvider';
import { ACCENT_THEMES } from '../../lib/themes';
import { useClickOutside } from '../../lib/hooks';
import { cn } from '../../lib/cn';

interface TopbarProps {
  onMenu: () => void;
  onQuickAdd: () => void;
}

export function Topbar({ onMenu, onQuickAdd }: TopbarProps) {
  const { resolved, setTheme, accent, accentTheme, setAccent } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);
  const today = format(new Date(), 'EEE, dd MMM yyyy');

  useClickOutside(paletteRef, () => setPaletteOpen(false));

  useEffect(() => {
    if (!paletteOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPaletteOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [paletteOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/80 pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenu}
            className="rounded-lg border border-line bg-surface p-2 text-muted shadow-sm transition hover:text-ink lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
              {today}
            </p>
            <p className="hidden text-[13px] font-medium text-ink sm:block">
              Your cash, clearly in view.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            onClick={onQuickAdd}
            icon={<Plus />}
            size="sm"
            className="h-9 px-3 sm:hidden"
            aria-label="Add transaction"
          />
          <Button
            onClick={onQuickAdd}
            icon={<Plus />}
            size="sm"
            className="hidden h-9 sm:inline-flex"
          >
            Add transaction
          </Button>

          <div ref={paletteRef} className="relative">
            <button
              type="button"
              onClick={() => setPaletteOpen((open) => !open)}
              className={cn(
                'relative flex h-9 w-9 items-center justify-center rounded-lg border bg-surface text-muted shadow-sm transition hover:text-ink',
                paletteOpen ? 'border-brand-500/50 ring-2 ring-brand-500/10' : 'border-line'
              )}
              aria-label="Choose color theme"
              aria-expanded={paletteOpen}
              title={`Theme: ${accentTheme.label}`}
            >
              <Palette className="h-4 w-4" />
              <span
                className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-surface"
                style={{ backgroundColor: accentTheme.swatch }}
              />
            </button>

            <AnimatePresence>
              {paletteOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  role="dialog"
                  aria-label="Color themes"
                  className="absolute right-0 z-50 mt-2 w-[17.5rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-xl"
                >
                  <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                    Color theme
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 p-1">
                    {ACCENT_THEMES.map((option) => {
                      const active = accent === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setAccent(option.id);
                            setPaletteOpen(false);
                          }}
                          className={cn(
                            'flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-center transition',
                            active
                              ? 'bg-brand-500/10 ring-1 ring-brand-500/30'
                              : 'hover:bg-elevated'
                          )}
                          aria-pressed={active}
                          title={option.label}
                        >
                          <span className="relative flex h-7 w-7 items-center justify-center">
                            <span
                              className="h-5 w-5 rounded-full shadow-sm"
                              style={{ backgroundColor: option.swatch }}
                            />
                            {active && (
                              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/25 text-white">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] font-semibold text-ink">{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
            className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-muted shadow-sm transition hover:text-ink"
            aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={resolved}
                initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                {resolved === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          <div className="ml-1 flex items-center gap-2.5 rounded-xl border border-line bg-surface py-1 pl-1 pr-1.5 shadow-sm sm:pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-[10px] font-bold text-white">
              CM
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="text-[11px] font-semibold text-ink">Cash Manager</p>
              <p className="text-[9px] text-muted">Personal account</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
