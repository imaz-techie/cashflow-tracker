/**
 * Exact decimal money helpers.
 * All arithmetic is done on integer paise (BigInt) so values such as
 * ₹1,250.50 never suffer from floating point drift.
 */

const UNSIGNED_AMOUNT_PATTERN = /^(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/;
const SIGNED_AMOUNT_PATTERN = /^-?(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/;
const MAX_CENTS = 999_999_999_999_999n; // NUMERIC(15,2)

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

function parseCents(value: string | number | bigint | null | undefined, allowNegative: boolean): bigint {
  if (value === null || value === undefined || value === '') return 0n;
  if (typeof value === 'bigint') return value;

  let raw = String(value).trim();

  // Normalise scientific notation defensively (should not occur from pg).
  if (/e/i.test(raw)) {
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) throw new MoneyError('Invalid amount');
    raw = numeric.toFixed(2);
  }

  if (!allowNegative && raw.startsWith('-')) {
    throw new MoneyError('Amount must be greater than zero');
  }

  const pattern = allowNegative ? SIGNED_AMOUNT_PATTERN : UNSIGNED_AMOUNT_PATTERN;
  if (!pattern.test(raw)) {
    throw new MoneyError('Amount must be a positive number with up to 2 decimals');
  }

  const negative = raw.startsWith('-');
  const [whole, fraction = ''] = (negative ? raw.slice(1) : raw).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (!allowNegative && cents <= 0n) throw new MoneyError('Amount must be greater than zero');
  if (cents > MAX_CENTS) throw new MoneyError('Amount exceeds the allowed maximum');
  return negative ? -cents : cents;
}

/** Parse a strictly positive transaction amount to paise. */
export function toCents(value: string | number | bigint | null | undefined): bigint {
  return parseCents(value, false);
}

/** Parse a signed balance / aggregate to paise (negatives allowed). */
export function toSignedCents(value: string | number | bigint | null | undefined): bigint {
  return parseCents(value, true);
}

/** Convert paise to a fixed 2-decimal string suitable for NUMERIC columns. */
export function centsToString(cents: bigint): string {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const whole = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${fraction}`;
}

/** Normalise a database amount (zero allowed) to a 2-decimal string. */
export function amountToString(value: string | number | null | undefined): string {
  return centsToString(toSignedCents(value));
}

export function addAmounts(...values: Array<string | number | null | undefined>): string {
  return centsToString(values.reduce<bigint>((total, value) => total + toSignedCents(value), 0n));
}

export function signedCents(
  transactionType: 'CASH_IN' | 'CASH_OUT',
  amount: string | number
): bigint {
  const cents = toCents(amount);
  return transactionType === 'CASH_IN' ? cents : -cents;
}

export function subAmounts(a: string, b: string): string {
  return centsToString(toSignedCents(a) - toSignedCents(b));
}

export function signedDelta(cashIn: string, cashOut: string): string {
  return centsToString(toSignedCents(cashIn) - toSignedCents(cashOut));
}
