import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatCompactCurrency } from '../../lib/format';
import { formatMonth } from '../../lib/dates';
import { ChartTooltip } from './ChartTooltip';
import { ChartEmpty } from './ChartEmpty';
import { useChartTheme } from './chartTheme';

interface Props {
  points: Array<{ month: string; closingBalance: string }>;
  height?: number;
}

export function BalanceLineChart({ points, height = 280 }: Props) {
  const theme = useChartTheme();
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');

  const data = points.map((point) => ({
    label: formatMonth(point.month),
    value: Number(point.closingBalance)
  }));

  if (data.every((point) => point.value === 0)) {
    return (
      <ChartEmpty
        height={height}
        title="No balance history yet"
        description="Your closing balance trend appears once there is money in the ledger."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id={`balance-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.brand} stopOpacity={0.28} />
            <stop offset="100%" stopColor={theme.brand} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={theme.grid} strokeDasharray="3 5" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: theme.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          minTickGap={20}
          dy={6}
        />
        <YAxis
          tick={{ fill: theme.axis, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => formatCompactCurrency(value)}
          width={58}
        />
        <ReferenceLine y={0} stroke={theme.muted} strokeDasharray="3 3" strokeOpacity={0.5} />
        <Tooltip
          cursor={{ stroke: theme.muted, strokeOpacity: 0.25, strokeDasharray: '4 4' }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload as never}
              label={props.label}
              valueFormatter={(value) => formatCompactCurrency(value)}
            />
          )}
        />
        <Area
          type="monotone"
          dataKey="value"
          name="Closing balance"
          stroke={theme.brand}
          strokeWidth={2.4}
          fill={`url(#balance-${id})`}
          dot={{ r: 2.5, fill: theme.brand, strokeWidth: 0 }}
          activeDot={{ r: 5, strokeWidth: 2, stroke: theme.surface }}
          animationDuration={800}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
