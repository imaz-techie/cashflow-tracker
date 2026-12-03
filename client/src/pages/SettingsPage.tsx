import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Download,
  IndianRupee,
  Laptop,
  Moon,
  ShieldCheck,
  Sun,
  Wallet
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { QueryError } from '../components/ui/QueryError';
import { ExportDialog } from '../components/reports/ExportDialog';
import { useTheme } from '../providers/ThemeProvider';
import { ApiError } from '../lib/api';
import { useDashboardSummary, useSettings, useUpdateSettings } from '../lib/queries';
import {
  formatDisplayDate,
  formatRangeLabel,
  todayInput,
  type DateRange
} from '../lib/dates';
import { formatCurrency, formatNumber } from '../lib/format';
import { ACCENT_THEMES } from '../lib/themes';
import { cn } from '../lib/cn';

const OPENING_BALANCE_PATTERN = /^(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/;

const ALL_TIME_RANGE: DateRange = {
  preset: 'all',
  startDate: '2000-01-01',
  endDate: todayInput()
};

const MODE_OPTIONS = [
  {
    value: 'light' as const,
    label: 'Light',
    description: 'Bright, clean surfaces',
    icon: Sun
  },
  {
    value: 'dark' as const,
    label: 'Dark',
    description: 'Easy on the eyes at night',
    icon: Moon
  },
  {
    value: 'system' as const,
    label: 'System',
    description: 'Follow your device setting',
    icon: Laptop
  }
];

export function SettingsPage() {
  const settingsQuery = useSettings();
  const updateSettings = useUpdateSettings();
  const dashboardQuery = useDashboardSummary(todayInput(), todayInput());
  const { theme, resolved, setTheme, accent, accentTheme, setAccent } = useTheme();

  const [openingBalance, setOpeningBalance] = useState('');
  const [error, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (settingsQuery.data) setOpeningBalance(settingsQuery.data.openingBalance);
  }, [settingsQuery.data]);

  const settings = settingsQuery.data;
  const summary = dashboardQuery.data;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const value = openingBalance.trim();

    if (!OPENING_BALANCE_PATTERN.test(value)) {
      setError('Enter zero or a positive amount with up to 2 decimals.');
      return;
    }
    if (settings && value === settings.openingBalance) {
      toast('Opening balance is already up to date.', { icon: '✓' });
      return;
    }

    try {
      const updated = await updateSettings.mutateAsync({
        openingBalance: value,
        currency: 'INR'
      });
      setOpeningBalance(updated.openingBalance);
      setError('');
      toast.success('Opening balance updated. All balances recalculated.');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not update the opening balance.';
      setError(message);
      toast.error(message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Configure your opening balance, appearance and exports."
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardBody>
            <CardHeader
              title="Opening balance"
              subtitle="The starting point for all running balances. This is the balance before your first transaction."
              action={<Badge tone="green">INR</Badge>}
            />

            {settingsQuery.isError ? (
              <QueryError
                compact
                message={
                  settingsQuery.error instanceof Error
                    ? settingsQuery.error.message
                    : undefined
                }
                onRetry={() => settingsQuery.refetch()}
              />
            ) : settingsQuery.isLoading ? (
              <div className="mt-6 space-y-3">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-10 w-full max-w-sm" />
              </div>
            ) : (
              <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
                <div className="rounded-2xl border border-brand-500/15 bg-gradient-to-br from-brand-500/[0.10] via-surface to-brand-300/[0.08] p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                    Current opening balance
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-ink">
                    {formatCurrency(settings?.openingBalance ?? 0)}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">
                    Included in available balance, historical closing balances and monthly
                    summaries.
                  </p>
                  {settings?.updatedAt && (
                    <p className="mt-3 text-[10px] text-muted/80">
                      Last updated {formatDisplayDate(settings.updatedAt.slice(0, 10))}
                    </p>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <Input
                    label="Opening balance amount"
                    value={openingBalance}
                    onChange={(event) => {
                      setOpeningBalance(event.target.value.replace(/[^\d.]/g, ''));
                      setError('');
                    }}
                    inputMode="decimal"
                    placeholder="0.00"
                    prefixNode={<IndianRupee className="h-3.5 w-3.5" />}
                    error={error}
                    hint="Zero or a positive amount, up to 2 decimals."
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" loading={updateSettings.isPending} icon={<Check />}>
                      Save opening balance
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setOpeningBalance(settings?.openingBalance ?? '0.00');
                        setError('');
                      }}
                      disabled={updateSettings.isPending}
                    >
                      Reset
                    </Button>
                  </div>
                  <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.07] px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">
                    Changing the opening balance updates every derived balance immediately. Your
                    transaction records are never modified.
                  </p>
                </form>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <CardHeader
              title="Live snapshot"
              subtitle="Calculated from all your transactions right now."
              action={<Wallet className="h-4 w-4 text-brand-600 dark:text-brand-400" />}
            />

            {dashboardQuery.isError ? (
              <QueryError compact onRetry={() => dashboardQuery.refetch()} />
            ) : dashboardQuery.isLoading ? (
              <div className="mt-5 space-y-3">
                <Skeleton className="h-9 w-40" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (
              <>
                <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Available balance · all time
                </p>
                <p
                  className={cn(
                    'mt-1 font-display text-2xl font-semibold tracking-tight',
                    Number(summary?.availableBalance ?? 0) < 0 ? 'text-rose-500' : 'text-ink'
                  )}
                >
                  {formatCurrency(summary?.availableBalance ?? 0)}
                </p>

                <div className="mt-5 space-y-2">
                  <div className="flex items-center justify-between rounded-xl border border-line/80 bg-canvas/40 px-3 py-2.5">
                    <span className="text-[11px] text-muted">All-time cash in</span>
                    <span className="text-xs font-semibold text-brand-600 numeric dark:text-brand-400">
                      {formatCurrency(summary?.allTime.cashIn ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-line/80 bg-canvas/40 px-3 py-2.5">
                    <span className="text-[11px] text-muted">All-time cash out</span>
                    <span className="text-xs font-semibold text-rose-500 numeric">
                      {formatCurrency(summary?.allTime.cashOut ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-line/80 bg-canvas/40 px-3 py-2.5">
                    <span className="text-[11px] text-muted">Transactions</span>
                    <span className="text-xs font-semibold text-ink numeric">
                      {formatNumber(summary?.allTime.transactionCount ?? 0)}
                    </span>
                  </div>
                </div>

                <Link
                  to="/transactions"
                  className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  Open the ledger
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardBody>
          <CardHeader
            title="Appearance"
            subtitle="Pick a color theme and light/dark mode. Preferences stay on this device."
            action={
              <Badge tone="neutral" dot>
                {accentTheme.label} · {resolved}
              </Badge>
            }
          />

          <div className="mt-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Color theme
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {ACCENT_THEMES.map((option) => {
                const active = accent === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAccent(option.id)}
                    aria-pressed={active}
                    className={cn(
                      'relative flex items-start gap-3 rounded-2xl border p-4 text-left transition',
                      active
                        ? 'border-brand-500/50 bg-brand-500/[0.06] ring-2 ring-brand-500/10'
                        : 'border-line bg-canvas/40 hover:border-muted/30 hover:bg-elevated'
                    )}
                  >
                    <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center">
                      <span
                        className="absolute inset-0 rounded-xl opacity-25"
                        style={{ backgroundColor: option.swatch }}
                      />
                      <span
                        className="relative h-5 w-5 rounded-full shadow-sm ring-2 ring-white/80 dark:ring-white/20"
                        style={{ backgroundColor: option.swatch }}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-ink">{option.label}</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">
                        {option.description}
                      </span>
                    </span>
                    {active && (
                      <span className="absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Mode
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {MODE_OPTIONS.map((option) => {
                const active = theme === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    aria-pressed={active}
                    className={cn(
                      'relative flex items-start gap-3 rounded-2xl border p-4 text-left transition',
                      active
                        ? 'border-brand-500/50 bg-brand-500/[0.06] ring-2 ring-brand-500/10'
                        : 'border-line bg-canvas/40 hover:border-muted/30 hover:bg-elevated'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                        active
                          ? 'bg-brand-500 text-white shadow-sm'
                          : 'bg-elevated text-muted'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-ink">{option.label}</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">
                        {option.description}
                      </span>
                    </span>
                    {active && (
                      <span className="absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardBody>
            <CardHeader
              title="Exports"
              subtitle="Download professional Excel or PDF reports with totals and closing balances."
              action={<Download className="h-4 w-4 text-brand-600 dark:text-brand-400" />}
            />
            <div className="mt-5 rounded-2xl border border-line bg-canvas/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ink">Complete data export</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    All cash in, cash out and date-wise balances from{' '}
                    {formatRangeLabel(ALL_TIME_RANGE)}.
                  </p>
                </div>
                <Badge tone="green">All time</Badge>
              </div>
              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => setExportOpen(true)}
                icon={<Download />}
              >
                Choose report & format
              </Button>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Reports include filtered records, period totals, the closing balance and the
              generation date.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <CardHeader
              title="System & data"
              subtitle="How your financial data is stored and calculated."
              action={<ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />}
            />
            <dl className="mt-5 divide-y divide-line">
              {[
                ['Currency', 'INR (₹)'],
                ['Precision', 'NUMERIC(15,2) · 2 decimals'],
                ['Balances', 'Calculated live — never stored'],
                ['Database', 'PostgreSQL / Neon'],
                ['Ordering', 'Date, creation time, then ID']
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[11px] text-muted">{label}</dt>
                  <dd className="text-right text-[11px] font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-brand-500/[0.07] px-3.5 py-2.5 text-[11px] text-brand-700 dark:text-brand-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Every balance can be traced back to a transaction record.
            </div>
          </CardBody>
        </Card>
      </div>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        range={ALL_TIME_RANGE}
        defaultReport="all"
        title="Export complete data"
      />
    </div>
  );
}
