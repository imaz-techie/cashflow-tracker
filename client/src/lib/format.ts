const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const numberFormatter = new Intl.NumberFormat('en-IN');

/** ₹1,250.50 — always two decimals, Indian grouping. */
export function formatCurrency(value: string | number): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) return '₹0.00';
  return inrFormatter.format(numeric);
}

/** Signed display for balance values: +₹1,250.50 / −₹1,250.50 */
export function formatSignedCurrency(value: string | number): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) return '₹0.00';
  const formatted = inrFormatter.format(Math.abs(numeric));
  if (numeric < 0) return `−${formatted}`;
  if (numeric > 0) return `+${formatted}`;
  return formatted;
}

export function formatNumber(value: number | string): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(numeric) ? numberFormatter.format(numeric) : '0';
}

/** Compact value for tight spaces (₹1.2L). Values under 1 lakh keep decimals. */
export function formatCompactCurrency(value: string | number): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) return '₹0';
  const abs = Math.abs(numeric);
  const sign = numeric < 0 ? '−' : '';
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
