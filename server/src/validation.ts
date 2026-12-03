import { z } from 'zod';
import { isValidDateString } from './lib/dates';
import { MoneyError, toCents } from './lib/money';

const dateString = z
  .string()
  .refine((value) => isValidDateString(value), 'Use a valid date in YYYY-MM-DD format');

const amountString = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .superRefine((value, ctx) => {
    try {
      toCents(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof MoneyError ? error.message : 'Invalid amount'
      });
    }
  });

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    z.string().trim().max(max, `Must be ${max} characters or fewer`).nullable()
  );

export const CASH_OUT_PARTICULARS = [
  'Porter Expenses',
  'Office Expenses',
  'Marketing Expenses'
] as const;

export const transactionInputSchema = z.object({
  transactionType: z.enum(['CASH_IN', 'CASH_OUT']),
  transactionDate: dateString,
  particulars: z
    .string({ required_error: 'Particulars is required' })
    .trim()
    .min(1, 'Particulars is required')
    .max(255, 'Particulars must be 255 characters or fewer'),
  narration: optionalText(2000),
  gcnNumber: optionalText(100),
  amount: amountString
});

export const transactionListQuerySchema = z
  .object({
    transactionType: z.enum(['CASH_IN', 'CASH_OUT']).optional(),
    startDate: dateString.optional(),
    endDate: dateString.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['date', 'amount', 'createdAt']).default('date'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
  })
  .refine(
    (value) => !value.startDate || !value.endDate || value.startDate <= value.endDate,
    { message: 'startDate must be on or before endDate', path: ['startDate'] }
  );

export const rangeQuerySchema = z
  .object({
    startDate: dateString,
    endDate: dateString,
    granularity: z.enum(['day', 'month']).optional()
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: 'startDate must be on or before endDate',
    path: ['startDate']
  });

export const singleDateQuerySchema = z.object({ date: dateString });

export const recentQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(8)
});

export const exportQuerySchema = z
  .object({
    report: z.enum(['cash-in', 'cash-out', 'all', 'monthly', 'balance']).default('all'),
    format: z.enum(['xlsx', 'pdf']).default('xlsx'),
    startDate: dateString,
    endDate: dateString
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: 'startDate must be on or before endDate',
    path: ['startDate']
  });

const openingBalanceSchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .superRefine((value, ctx) => {
    if (!/^(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Opening balance must be zero or a positive number with up to 2 decimals'
      });
    }
  });

export const settingsInputSchema = z.object({
  openingBalance: openingBalanceSchema,
  currency: z.string().trim().min(1).max(10).default('INR')
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type ExportQuery = z.infer<typeof exportQuerySchema>;
