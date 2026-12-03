import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { QuickAddModal } from '../transactions/QuickAddModal';
import { TransactionFormModal } from '../transactions/TransactionFormModal';
import type { TransactionType } from '../../types';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState<TransactionType>('CASH_IN');
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const openForType = (type: TransactionType) => {
    setFormType(type);
    setQuickAddOpen(false);
    setSidebarOpen(false);
    // Let the chooser close before opening the form modal.
    window.setTimeout(() => setFormOpen(true), 120);
  };

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand-500/[0.10] blur-3xl" />
        <div className="absolute -left-32 top-1/3 h-[360px] w-[360px] rounded-full bg-brand-300/[0.08] blur-3xl" />
      </div>

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onQuickAdd={() => setQuickAddOpen(true)}
      />

      <div className="lg:pl-[264px]">
        <Topbar onMenu={() => setSidebarOpen(true)} onQuickAdd={() => setQuickAddOpen(true)} />

        <main className="mx-auto w-full max-w-[1440px] px-3 pb-20 pt-4 sm:px-6 sm:pb-14 sm:pt-6 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSelect={openForType}
      />
      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialType={formType}
      />
    </div>
  );
}
