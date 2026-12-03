import { describe, expect, it } from 'vitest';
import { addAmounts, centsToString, subAmounts, toCents, toSignedCents } from '../lib/money';
import { isValidDateString, monthKeysBetween } from '../lib/dates';

describe('money helpers', () => {
  it('parses decimals exactly', () => {
    expect(toCents('1250.50')).toBe(125050n);
    expect(toCents('0.01')).toBe(1n);
    expect(toCents(999.99)).toBe(99999n);
  });

  it('rejects zero, negative and over-precise amounts', () => {
    expect(() => toCents('0')).toThrow();
    expect(() => toCents('-5')).toThrow();
    expect(() => toCents('10.999')).toThrow();
    expect(() => toCents('abc')).toThrow();
  });

  it('adds and subtracts without floating point drift', () => {
    expect(addAmounts('0.10', '0.20')).toBe('0.30');
    expect(addAmounts('1250.50', '-250.25')).toBe('1000.25');
    expect(subAmounts('1000.00', '1250.50')).toBe('-250.50');
    expect(toSignedCents('-250.50')).toBe(-25050n);
    expect(centsToString(-1n)).toBe('-0.01');
  });
});

describe('date helpers', () => {
  it('validates real calendar dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('28-02-2026')).toBe(false);
  });

  it('builds continuous month keys across year boundaries', () => {
    expect(monthKeysBetween('2025-11-15', '2026-02-02')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02'
    ]);
  });
});
