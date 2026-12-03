import {
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths
} from 'date-fns';

export type RangePreset =
  | 'today'
  | 'week'
  | 'month'
  | 'lastMonth'
  | 'last3Months'
  | 'last6Months'
  | 'year'
  | 'all'
  | 'custom';

export interface DateRange {
  preset: RangePreset;
  startDate: string;
  endDate: string;
}

export const DASHBOARD_PRESETS: Array<{ key: RangePreset; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'year', label: 'This year' }
];

export const REPORT_PRESETS: Array<{ key: RangePreset; label: string }> = [
  { key: 'month', label: 'Current month' },
  { key: 'lastMonth', label: 'Previous month' },
  { key: 'last3Months', label: 'Last 3 months' },
  { key: 'last6Months', label: 'Last 6 months' },
  { key: 'year', label: 'Current year' }
];

export const HISTORY_PRESETS: Array<{ key: RangePreset; label: string }> = [
  { key: 'all', label: 'All time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'year', label: 'This year' }
];

export const PRESET_LABEL: Record<RangePreset, string> = {
  today: 'Today',
  week: 'This week',
  month: 'This month',
  lastMonth: 'Last month',
  last3Months: 'Last 3 months',
  last6Months: 'Last 6 months',
  year: 'This year',
  all: 'All time',
  custom: 'Custom range'
};

export function toDateInput(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function presetRange(preset: Exclude<RangePreset, 'custom'>, now = new Date()): DateRange {
  const today = toDateInput(now);
  switch (preset) {
    case 'today':
      return { preset, startDate: today, endDate: today };
    case 'week':
      return {
        preset,
        startDate: toDateInput(startOfWeek(now, { weekStartsOn: 1 })),
        endDate: toDateInput(endOfWeek(now, { weekStartsOn: 1 }))
      };
    case 'month':
      return {
        preset,
        startDate: toDateInput(startOfMonth(now)),
        endDate: toDateInput(endOfMonth(now))
      };
    case 'lastMonth': {
      const previous = subMonths(now, 1);
      return {
        preset,
        startDate: toDateInput(startOfMonth(previous)),
        endDate: toDateInput(endOfMonth(previous))
      };
    }
    case 'last3Months':
      return {
        preset,
        startDate: toDateInput(startOfMonth(subMonths(now, 2))),
        endDate: today
      };
    case 'last6Months':
      return {
        preset,
        startDate: toDateInput(startOfMonth(subMonths(now, 5))),
        endDate: today
      };
    case 'year':
      return {
        preset,
        startDate: toDateInput(startOfYear(now)),
        endDate: toDateInput(endOfYear(now))
      };
    case 'all':
      return { preset, startDate: '2000-01-01', endDate: today };
    default:
      return { preset: 'month', startDate: toDateInput(startOfMonth(now)), endDate: today };
  }
}

export function defaultDashboardRange(): DateRange {
  return presetRange('month');
}

export function defaultReportRange(): DateRange {
  return presetRange('last6Months');
}

export function formatDisplayDate(value: string): string {
  try {
    return format(parseISO(value), 'dd MMM yyyy');
  } catch {
    return value;
  }
}

export function formatShortDate(value: string): string {
  try {
    return format(parseISO(value), 'dd MMM');
  } catch {
    return value;
  }
}

export function formatMonth(value: string): string {
  try {
    return format(parseISO(`${value}-01`), 'MMM yyyy');
  } catch {
    return value;
  }
}

export function formatPeriodLabel(period: string, granularity: 'day' | 'month'): string {
  return granularity === 'month' ? formatMonth(period) : formatShortDate(period);
}

export function formatRangeLabel(range: Pick<DateRange, 'startDate' | 'endDate'>): string {
  const start = parseISO(range.startDate);
  const end = parseISO(range.endDate);
  const startYear = format(start, 'yyyy');
  const endYear = format(end, 'yyyy');
  if (range.startDate === range.endDate) return format(start, 'dd MMM yyyy');
  if (startYear === endYear) {
    return `${format(start, 'dd MMM')} – ${format(end, 'dd MMM yyyy')}`;
  }
  return `${format(start, 'dd MMM yyyy')} – ${format(end, 'dd MMM yyyy')}`;
}

export function todayInput(): string {
  return toDateInput(new Date());
}

export function monthDayLabel(period: string): string {
  try {
    return format(parseISO(period), 'dd');
  } catch {
    return period;
  }
}
