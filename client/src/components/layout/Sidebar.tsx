import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  LayoutDashboard,
  Plus,
  ReceiptText,
  Settings,
  X
} from 'lucide-react';
import { Logo } from './Logo';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/cash-in', label: 'Cash In', icon: ArrowDownToLine },
  { to: '/cash-out', label: 'Cash Out', icon: ArrowUpFromLine },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings }
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  onQuickAdd: () => void;
}

function SidebarContent({ onClose, onQuickAdd }: Omit<SidebarProps, 'open'>) {
  const location = useLocation();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pt-5">
        <Logo />
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4">
        <Button
          onClick={() => {
            onQuickAdd();
            onClose();
          }}
          icon={<Plus />}
          fullWidth
          className="h-10 shadow-glow"
        >
          New transaction
        </Button>
      </div>

      <nav className="mt-6 flex-1 space-y-1 px-3" aria-label="Main navigation">
        <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/80">
          Menu
        </p>
        {NAV_ITEMS.map((item) => {
          const active = item.end
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors',
                active ? 'text-brand-700 dark:text-brand-300' : 'text-muted hover:text-ink'
              )}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-xl border border-brand-500/15 bg-brand-500/10"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <item.icon
                className={cn(
                  'relative z-10 h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-105',
                  active ? 'text-brand-600 dark:text-brand-400' : 'text-muted'
                )}
                strokeWidth={active ? 2.2 : 1.9}
              />
              <span className="relative z-10">{item.label}</span>
              {active && (
                <span className="relative z-10 ml-auto h-1.5 w-1.5 rounded-full bg-brand-500" />
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4">
        <div className="relative overflow-hidden rounded-2xl border border-brand-500/15 bg-gradient-to-br from-brand-500/15 via-brand-500/5 to-brand-300/10 p-4">
          <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-brand-500/15 blur-xl" />
          <p className="text-xs font-semibold text-ink">Accurate to the paisa</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Balances are always calculated live from your transactions.
          </p>
          <div className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-brand-700 dark:text-brand-300">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            INR · PostgreSQL
          </div>
        </div>
        <p className="mt-4 px-1 text-[10px] text-muted/70">© {new Date().getFullYear()} CashFlow</p>
      </div>
    </div>
  );
}

export function Sidebar({ open, onClose, onQuickAdd }: SidebarProps) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-line bg-surface/80 backdrop-blur-xl lg:block">
        <SidebarContent onClose={onClose} onQuickAdd={onQuickAdd} />
      </aside>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 38 }}
              className="absolute inset-y-0 left-0 w-[min(286px,88vw)] border-r border-line bg-surface pt-[env(safe-area-inset-top,0px)] shadow-2xl"
            >
              <SidebarContent onClose={onClose} onQuickAdd={onQuickAdd} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
