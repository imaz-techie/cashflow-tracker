import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { ExpenseDistributionItem } from '../../types';
import { formatCurrency } from '../../lib/format';
import { useDonutColors } from './chartTheme';

interface Props {
  items: ExpenseDistributionItem[];
  total: string;
  height?: number;
}

function ChartLabel({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number }> }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-line bg-surface/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <p className="font-medium text-ink">{payload[0].name}</p>
      <p className="mt-0.5 font-semibold text-rose-500 numeric">{formatCurrency(payload[0].value)}</p>
    </div>
  );
}

export function ExpenseDonut({ items, total, height = 240 }: Props) {
  const colors = useDonutColors();
  const sorted = [...items].sort((a, b) => Number(b.amount) - Number(a.amount));
  const visible = sorted.length > 7 ? sorted.slice(0, 6) : sorted;
  const otherTotal =
    sorted.length > 7
      ? sorted.slice(6).reduce((sum, item) => sum + Number(item.amount), 0)
      : 0;

  const data = [
    ...visible.map((item) => ({ name: item.particular, value: Number(item.amount) })),
    ...(otherTotal > 0 ? [{ name: 'Other', value: otherTotal }] : [])
  ];

  if (data.length === 0) {
    return (
      <div className="flex h-[240px] flex-col items-center justify-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border-4 border-dashed border-line" />
        <p className="text-sm font-medium text-ink">No cash out yet</p>
        <p className="mt-1 max-w-[220px] text-xs text-muted">
          Expense distribution appears once you record outgoing cash in this period.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-[220px] w-full max-w-[240px] shrink-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="64%"
              outerRadius="92%"
              paddingAngle={2.5}
              cornerRadius={5}
              stroke="none"
              animationDuration={750}
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartLabel />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Total out</p>
          <p className="mt-0.5 px-6 text-base font-semibold text-ink numeric">{formatCurrency(total)}</p>
          <p className="text-[10px] text-muted">{data.length} categories</p>
        </div>
      </div>
      <div className="w-full min-w-0 flex-1 space-y-2">
        {data.map((entry, index) => {
          const percentage =
            Number(total) > 0 ? (entry.value / Number(total)) * 100 : 0;
          return (
            <div key={entry.name} className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: colors[index % colors.length] }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] font-medium text-ink">{entry.name}</p>
                  <p className="shrink-0 text-[10px] text-muted numeric">
                    {percentage.toFixed(0)}%
                  </p>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.max(2, percentage)}%`,
                      backgroundColor: colors[index % colors.length]
                    }}
                  />
                </div>
              </div>
              <p className="shrink-0 text-[10px] font-semibold text-ink numeric">
                {formatCurrency(entry.value)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
