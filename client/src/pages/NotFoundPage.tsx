import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Compass } from 'lucide-react';
import { Logo } from '../components/layout/Logo';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center"
      >
        <Logo className="mb-8" />
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
          <Compass className="h-6 w-6" />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-400">
          404 — Page not found
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
          This page isn’t in the ledger
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          The page you’re looking for may have moved or never existed. Head back to your
          dashboard to keep tracking your cash.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 text-sm font-medium text-white shadow-sm transition hover:from-brand-400 hover:to-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
      </motion.div>
    </div>
  );
}
