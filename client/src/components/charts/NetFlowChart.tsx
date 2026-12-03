import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  points: Array<{ month: string; netFlow: string }>;
  height?: number;
}

/** Month-wise net movement. Positive months are green, negative months are red. */
export function NetFlowChart({ points, height = 260 }: Props) {
  const theme = useChartTheme();
  const data = points.map((point) => ({
    label: formatMonth(point.month),
    value: Number(point.netFlow)
  }));

  if (data.every((point) => point.value === 0)) {
    return (
      <ChartEmpty
        height={height}
        title="No monthly movement yet"
        description="Month-wise surplus and deficit will appear here as you add transactions."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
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
          cursor={{ fill: theme.dark ? 'rgba(148,163,184,0.08)' : 'rgba(100,116,139,0.06)' }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload as never}
              label={props.label}
            />
          )}
        />
        <Bar dataKey="value" name="Net flow" radius={[4, 4, 0, 0]} maxBarSize={30} animationDuration={700}>
          {data.map((entry) => (
            <Cell
              key={entry.label}
              fill={entry.value < 0 ? theme.rose : theme.brand}
              fillOpacity={0.85}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
