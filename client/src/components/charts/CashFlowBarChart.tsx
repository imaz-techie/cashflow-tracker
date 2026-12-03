import { useId } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { CashFlowPoint } from '../../types';
import { formatCompactCurrency, formatCurrency } from '../../lib/format';
import { formatPeriodLabel } from '../../lib/dates';
import { ChartTooltip } from './ChartTooltip';
import { ChartEmpty } from './ChartEmpty';
import { useChartTheme } from './chartTheme';

interface Props {
  points: CashFlowPoint[];
  granularity: 'day' | 'month';
  height?: number;
}

export function CashFlowBarChart({ points, granularity, height = 280 }: Props) {
  const theme = useChartTheme();
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');

  const data = points.map((point) => ({
    ...point,
    label: formatPeriodLabel(point.period, granularity),
    inValue: Number(point.cashIn),
    outValue: Number(point.cashOut)
  }));

  if (data.every((point) => point.inValue === 0 && point.outValue === 0)) {
    return (
      <ChartEmpty
        height={height}
        title="No cash movement yet"
        description="Once you record cash in or cash out, the comparison will appear here."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barGap={2}>
        <defs>
          <linearGradient id={`in-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.brand} stopOpacity={0.95} />
            <stop offset="100%" stopColor={theme.brand} stopOpacity={0.55} />
          </linearGradient>
          <linearGradient id={`out-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.rose} stopOpacity={0.9} />
            <stop offset="100%" stopColor={theme.rose} stopOpacity={0.5} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={theme.grid} strokeDasharray="3 5" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: theme.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={18}
          dy={6}
        />
        <YAxis
          tick={{ fill: theme.axis, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => formatCompactCurrency(value)}
          width={58}
        />
        <Tooltip
          cursor={{ fill: theme.dark ? 'rgba(148,163,184,0.08)' : 'rgba(100,116,139,0.06)' }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload as never}
              label={props.label}
              valueFormatter={formatCurrency}
            />
          )}
        />
        <Bar
          dataKey="inValue"
          name="Cash In"
          fill={`url(#in-${id})`}
          radius={[5, 5, 0, 0]}
          maxBarSize={22}
          animationDuration={700}
        />
        <Bar
          dataKey="outValue"
          name="Cash Out"
          fill={`url(#out-${id})`}
          radius={[5, 5, 0, 0]}
          maxBarSize={22}
          animationDuration={700}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
