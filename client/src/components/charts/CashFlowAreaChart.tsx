import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { CashFlowPoint } from '../../types';
import { formatCompactCurrency } from '../../lib/format';
import { formatPeriodLabel } from '../../lib/dates';
import { ChartTooltip } from './ChartTooltip';
import { ChartEmpty } from './ChartEmpty';
import { useChartTheme } from './chartTheme';

interface Props {
  points: CashFlowPoint[];
  granularity: 'day' | 'month';
  height?: number;
}

export function CashFlowAreaChart({ points, granularity, height = 280 }: Props) {
  const theme = useChartTheme();
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');

  const data = points.map((point) => ({
    ...point,
    label: formatPeriodLabel(point.period, granularity),
    inValue: Number(point.cashIn),
    outValue: Number(point.cashOut),
    netValue: Number(point.net)
  }));

  if (data.every((point) => point.inValue === 0 && point.outValue === 0)) {
    return (
      <ChartEmpty
        height={height}
        title="No cash flow to chart yet"
        description="Add your first cash in or cash out and the trend will build automatically."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id={`area-in-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.teal} stopOpacity={0.28} />
            <stop offset="100%" stopColor={theme.teal} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`area-out-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.rose} stopOpacity={0.2} />
            <stop offset="100%" stopColor={theme.rose} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={theme.grid} strokeDasharray="3 5" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: theme.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={24}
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
          cursor={{ stroke: theme.muted, strokeOpacity: 0.25, strokeDasharray: '4 4' }}
          content={(props) => (
            <ChartTooltip active={props.active} payload={props.payload as never} label={props.label} />
          )}
        />
        <Area
          type="monotone"
          dataKey="inValue"
          name="Cash In"
          stroke={theme.teal}
          strokeWidth={2.2}
          fill={`url(#area-in-${id})`}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: theme.surface }}
          animationDuration={800}
        />
        <Area
          type="monotone"
          dataKey="outValue"
          name="Cash Out"
          stroke={theme.rose}
          strokeWidth={2.2}
          fill={`url(#area-out-${id})`}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: theme.surface }}
          animationDuration={800}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
