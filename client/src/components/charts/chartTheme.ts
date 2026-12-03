import { useMemo } from 'react';
import { useTheme } from '../../providers/ThemeProvider';

export function useChartTheme() {
  const { resolved, accentTheme } = useTheme();
  const dark = resolved === 'dark';

  return useMemo(
    () => ({
      dark,
      grid: dark ? '#243244' : '#e8edf3',
      axis: dark ? '#94a3b8' : '#64748b',
      surface: dark ? '#131d2d' : '#ffffff',
      border: dark ? '#2b3a4e' : '#e2e8f0',
      ink: dark ? '#f1f5f9' : '#0f172a',
      muted: dark ? '#94a3b8' : '#64748b',
      brand: accentTheme.brandHex,
      brandSoft: accentTheme.brandSoftHex,
      teal: '#14b8a6',
      rose: '#f43f5e',
      roseSoft: '#fda4af',
      amber: '#f59e0b',
      sky: '#0ea5e9',
      indigo: '#6366f1',
      violet: '#8b5cf6',
      slate: '#94a3b8'
    }),
    [accentTheme.brandHex, accentTheme.brandSoftHex, dark]
  );
}

export function useDonutColors(): string[] {
  const { accentTheme } = useTheme();
  return useMemo(
    () => [
      accentTheme.brandHex,
      '#14b8a6',
      '#0ea5e9',
      '#6366f1',
      '#f59e0b',
      '#f43f5e',
      '#8b5cf6',
      '#64748b'
    ],
    [accentTheme.brandHex]
  );
}

/** @deprecated Prefer useDonutColors() so the active accent leads the palette. */
export const DONUT_COLORS = [
  '#10b981',
  '#14b8a6',
  '#0ea5e9',
  '#6366f1',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#64748b'
];
