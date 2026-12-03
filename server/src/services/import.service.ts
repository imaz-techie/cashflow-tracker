import path from 'node:path';
import ExcelJS from 'exceljs';
import type { Db } from '../db';
import { ApiError } from '../lib/http';
import { isValidDateString } from '../lib/dates';
import { centsToString, toCents } from '../lib/money';
import type { TransactionType } from './transactions.service';

export type ImportMode = 'single' | 'split';

export interface ImportColumn {
  key: string;
  label: string;
  index: number;
}

export interface ImportMapping {
  date: string | null;
  particulars: string | null;
  type: string | null;
  amount: string | null;
  cashIn: string | null;
  cashOut: string | null;
  narration: string | null;
}

export interface ImportFileInput {
  fileName: string;
  contentBase64: string;
}

export interface ImportPreviewOptions {
  mapping?: Partial<ImportMapping> | null;
  mode?: ImportMode;
  positiveType?: TransactionType;
}

export interface ImportCommitOptions extends ImportPreviewOptions {
  skipDuplicates?: boolean;
  skipInvalid?: boolean;
}

export interface ImportPreviewRow {
  rowNumber: number;
  date: string | null;
  transactionType: TransactionType | null;
  particulars: string;
  narration: string | null;
  amount: string | null;
  valid: boolean;
  duplicate: boolean;
  errors: string[];
}

export interface ImportPreview {
  fileName: string;
  sheetName: string;
  headerRow: number;
  columns: ImportColumn[];
  mapping: ImportMapping;
  mode: ImportMode;
  positiveType: TransactionType;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  importableRows: number;
  dateRange: { startDate: string; endDate: string } | null;
  totals: { cashIn: string; cashOut: string; net: string };
  sampleRows: ImportPreviewRow[];
  errors: Array<{ rowNumber: number; messages: string[] }>;
  warnings: string[];
}

export interface ImportResult {
  imported: number;
  skippedDuplicates: number;
  skippedInvalid: number;
  totalRows: number;
  importedCashIn: string;
  importedCashOut: string;
}

interface RawRow {
  rowNumber: number;
  values: string[];
}

interface RawSheet {
  fileName: string;
  sheetName: string;
  rows: RawRow[];
  warnings: string[];
}

interface ParsedRow extends ImportPreviewRow {}

interface ParsedSheet {
  fileName: string;
  sheetName: string;
  headerRow: number;
  columns: ImportColumn[];
  mapping: ImportMapping;
  mode: ImportMode;
  positiveType: TransactionType;
  totalRows: number;
  rows: ParsedRow[];
  warnings: string[];
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_DATA_ROWS = 10_000;
const SAMPLE_LIMIT = 50;
const ERROR_LIMIT = 50;

const MAPPING_FIELDS: Array<keyof ImportMapping> = [
  'date',
  'particulars',
  'type',
  'amount',
  'cashIn',
  'cashOut',
  'narration'
];

const HEADER_ALIASES: Record<keyof ImportMapping, string[]> = {
  date: ['date', 'transaction date', 'txn date', 'value date', 'posting date', 'dt'],
  particulars: [
    'particulars',
    'particular',
    'description',
    'desc',
    'details',
    'transaction details',
    'payee',
    'party',
    'purpose',
    'item',
    'category'
  ],
  type: [
    'type',
    'transaction type',
    'txn type',
    'dr cr',
    'cr dr',
    'debit credit',
    'credit debit',
    'payment type',
    'entry type'
  ],
  amount: ['amount', 'amt', 'transaction amount', 'value', 'total', 'net amount'],
  cashIn: [
    'cash in',
    'cashin',
    'credit',
    'credit amount',
    'deposit',
    'deposits',
    'received',
    'receipt',
    'receipts',
    'inflow',
    'income',
    'cr'
  ],
  cashOut: [
    'cash out',
    'cashout',
    'debit',
    'debit amount',
    'withdrawal',
    'withdrawals',
    'paid',
    'payment',
    'expense',
    'expenses',
    'outflow',
    'spent',
    'dr'
  ],
  narration: ['narration', 'notes', 'note', 'remarks', 'remark', 'comments', 'comment', 'memo']
};

function tokenize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsTokenSequence(value: string, sequence: string): boolean {
  if (!value || !sequence) return false;
  return ` ${value} `.includes(` ${sequence} `);
}

function headerMatchScore(value: string, aliases: string[]): number {
  const normalized = tokenize(value);
  if (!normalized) return 0;

  let best = 0;
  for (const alias of aliases) {
    const normalizedAlias = tokenize(alias);
    if (!normalizedAlias) continue;
    if (normalized === normalizedAlias) {
      best = Math.max(best, 100 + normalizedAlias.length);
    } else if (containsTokenSequence(normalized, normalizedAlias)) {
      best = Math.max(best, 50 + normalizedAlias.length);
    }
  }
  return best;
}

interface DetectedMapping {
  mapping: ImportMapping;
  mode: ImportMode;
  score: number;
  matchedFields: number;
}

function detectMapping(labels: string[]): DetectedMapping {
  const used = new Set<number>();
  const mapping: ImportMapping = {
    date: null,
    particulars: null,
    type: null,
    amount: null,
    cashIn: null,
    cashOut: null,
    narration: null
  };

  let score = 0;
  let matchedFields = 0;

  const assign = (field: keyof ImportMapping) => {
    let bestIndex = -1;
    let bestScore = 0;
    labels.forEach((label, index) => {
      if (used.has(index)) return;
      const candidateScore = headerMatchScore(label, HEADER_ALIASES[field]);
      if (candidateScore > bestScore) {
        bestScore = candidateScore;
        bestIndex = index;
      }
    });
    if (bestIndex >= 0) {
      used.add(bestIndex);
      mapping[field] = String(bestIndex);
      score += bestScore;
      matchedFields += 1;
    }
  };

  // Priority matters: specific type columns such as "Dr / Cr" must be claimed
  // before the single-word Cr/Dr aliases are considered for split columns.
  assign('date');
  assign('particulars');
  assign('type');
  assign('amount');
  assign('cashIn');
  assign('cashOut');
  assign('narration');

  // If a file only has a "Narration" or "Description" text column, use it for
  // particulars so the import remains useful.
  if (!mapping.particulars && mapping.narration) {
    mapping.particulars = mapping.narration;
    mapping.narration = null;
  }

  const mode: ImportMode =
    mapping.cashIn !== null && mapping.cashOut !== null ? 'split' : 'single';

  return { mapping, mode, score, matchedFields };
}

function columnLetter(index: number): string {
  let value = index + 1;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function formatDateObject(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(
    value.getUTCDate()
  ).padStart(2, '0')}`;
}

function cellValueToText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return formatDateObject(value);

  if (typeof value === 'object') {
    const candidate = value as {
      richText?: Array<{ text?: string }>;
      result?: ExcelJS.CellValue;
      text?: string;
      hyperlink?: string;
      error?: string;
    };
    if (candidate.richText) {
      return candidate.richText.map((part) => part.text ?? '').join('').trim();
    }
    if (candidate.result !== undefined) {
      return cellValueToText(candidate.result);
    }
    if (candidate.text !== undefined) return String(candidate.text).trim();
    if (candidate.hyperlink) return candidate.hyperlink.trim();
    if (candidate.error) return '';
    return '';
  }

  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  return String(value).trim();
}

function parseDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell);
      cell = '';
    } else if (character === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (character !== '\r') {
      cell += character;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? '';
  let quoted = false;
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };

  for (let index = 0; index < firstLine.length; index += 1) {
    const character = firstLine[index];
    if (character === '"') {
      if (quoted && firstLine[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && character in counts) {
      counts[character] += 1;
    }
  }

  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function parseCsv(buffer: Buffer): RawSheet {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (!text.trim()) throw new ApiError(422, 'The CSV file is empty.', 'EMPTY_IMPORT_FILE');

  const delimiter = detectDelimiter(text);
  const rows = parseDelimitedRows(text, delimiter)
    .map((values, index) => ({
      rowNumber: index + 1,
      values: values.map((value) => value.trim())
    }))
    .filter((row) => row.values.some((value) => value.length > 0));

  return {
    fileName: 'CSV file',
    sheetName: 'CSV',
    rows,
    warnings: []
  };
}

async function parseExcel(buffer: Buffer): Promise<RawSheet> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new ApiError(
      422,
      'Could not read that Excel file. Save it as .xlsx or .csv and try again.',
      'INVALID_IMPORT_FILE'
    );
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new ApiError(422, 'The workbook does not contain a worksheet.', 'EMPTY_IMPORT_FILE');
  }

  const rows: RawRow[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    const normalized = values.map((value) => cellValueToText(value as ExcelJS.CellValue));
    if (normalized.some((value) => value.length > 0)) {
      rows.push({ rowNumber, values: normalized });
    }
  });

  return {
    fileName: 'Excel workbook',
    sheetName: worksheet.name,
    rows,
    warnings:
      workbook.worksheets.length > 1
        ? [`Only the first sheet (“${worksheet.name}”) will be imported.`]
        : []
  };
}

function decodeBase64(input: ImportFileInput): Buffer {
  const raw = input.contentBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!raw) throw new ApiError(422, 'Choose a file to import.', 'EMPTY_IMPORT_FILE');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(raw)) {
    throw new ApiError(422, 'The uploaded file is not valid base64 data.', 'INVALID_IMPORT_FILE');
  }
  const buffer = Buffer.from(raw, 'base64');
  if (buffer.length === 0) throw new ApiError(422, 'The uploaded file is empty.', 'EMPTY_IMPORT_FILE');
  if (buffer.length > MAX_FILE_BYTES) {
    throw new ApiError(413, 'The file is larger than 8 MB. Split it into smaller files.', 'FILE_TOO_LARGE');
  }
  return buffer;
}

async function readSheet(input: ImportFileInput): Promise<RawSheet> {
  const extension = path.extname(input.fileName || '').toLowerCase();
  const buffer = decodeBase64(input);
  const displayName = path.basename(input.fileName || 'import');

  let sheet: RawSheet;
  if (extension === '.csv') {
    sheet = parseCsv(buffer);
  } else if (extension === '.xls') {
    throw new ApiError(
      422,
      'Legacy .xls files are not supported. Save the file as .xlsx or .csv and try again.',
      'UNSUPPORTED_FILE_TYPE'
    );
  } else if (extension === '.xlsx' || extension === '.xlsm') {
    sheet = await parseExcel(buffer);
  } else if (buffer.subarray(0, 2).toString('ascii') === 'PK') {
    // Fall back to Excel parsing when the browser did not supply an extension.
    sheet = await parseExcel(buffer);
  } else {
    throw new ApiError(
      422,
      'Unsupported file type. Upload an .xlsx, .xlsm or .csv file.',
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  return { ...sheet, fileName: displayName };
}

function findHeader(
  rows: RawRow[]
): { headerIndex: number; headerRow: RawRow; detected: DetectedMapping } | null {
  let best:
    | { headerIndex: number; headerRow: RawRow; detected: DetectedMapping; rank: number }
    | null = null;

  const candidates = rows.slice(0, 30);
  candidates.forEach((row, index) => {
    const detected = detectMapping(row.values);
    const hasDate = detected.mapping.date !== null;
    const hasMoney =
      detected.mapping.amount !== null ||
      detected.mapping.cashIn !== null ||
      detected.mapping.cashOut !== null;
    const hasText = detected.mapping.particulars !== null || detected.mapping.narration !== null;
    if (!hasDate || !hasMoney || !hasText) return;

    const nonEmpty = row.values.filter((value) => value.trim().length > 0).length;
    const rank = detected.score + detected.matchedFields * 10 + nonEmpty;
    if (!best || rank > best.rank) {
      best = { headerIndex: index, headerRow: row, detected, rank };
    }
  });

  return best ? { headerIndex: best.headerIndex, headerRow: best.headerRow, detected: best.detected } : null;
}

function buildColumns(headerRow: RawRow): ImportColumn[] {
  let lastNonEmpty = -1;
  headerRow.values.forEach((value, index) => {
    if (value.trim().length > 0) lastNonEmpty = index;
  });
  if (lastNonEmpty < 0) return [];

  return Array.from({ length: lastNonEmpty + 1 }, (_, index) => {
    const label = headerRow.values[index]?.trim() || `Column ${columnLetter(index)}`;
    return { key: String(index), label, index };
  });
}

function mergeMapping(
  detected: ImportMapping,
  provided: Partial<ImportMapping> | null | undefined
): ImportMapping {
  const merged = { ...detected };
  if (provided) {
    for (const field of MAPPING_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(provided, field)) {
        merged[field] = provided[field] ?? null;
      }
    }
  }
  return merged;
}

function assertColumn(
  mapping: ImportMapping,
  field: keyof ImportMapping,
  columns: ImportColumn[],
  required: boolean
): void {
  const key = mapping[field];
  if (key === null || key === undefined || key === '') {
    if (required) {
      throw new ApiError(
        422,
        `Choose a ${field === 'cashIn' ? 'Cash In' : field === 'cashOut' ? 'Cash Out' : field} column to continue.`,
        'IMPORT_MAPPING_REQUIRED',
        { field }
      );
    }
    return;
  }
  if (!columns.some((column) => column.key === key)) {
    throw new ApiError(
      422,
      `The selected ${field} column is not part of this file.`,
      'INVALID_IMPORT_MAPPING',
      { field }
    );
  }
}

function validateMapping(
  mapping: ImportMapping,
  columns: ImportColumn[],
  mode: ImportMode
): ImportMapping {
  assertColumn(mapping, 'date', columns, true);
  assertColumn(mapping, 'particulars', columns, true);

  if (mode === 'single') {
    assertColumn(mapping, 'amount', columns, true);
    if (mapping.type !== null) assertColumn(mapping, 'type', columns, false);
  } else {
    if (mapping.cashIn === null && mapping.cashOut === null) {
      throw new ApiError(
        422,
        'Choose at least one Cash In or Cash Out column to continue.',
        'IMPORT_MAPPING_REQUIRED'
      );
    }
    if (mapping.cashIn !== null) assertColumn(mapping, 'cashIn', columns, false);
    if (mapping.cashOut !== null) assertColumn(mapping, 'cashOut', columns, false);
  }

  if (mapping.narration !== null) assertColumn(mapping, 'narration', columns, false);

  return mapping;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
};

function buildDate(year: number, month: number, day: number): string | null {
  let normalizedYear = year;
  if (normalizedYear < 100) normalizedYear += normalizedYear <= 79 ? 2000 : 1900;
  const value = `${String(normalizedYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return isValidDateString(value) ? value : null;
}

function parseDateValue(value: string): string | null {
  const text = value.trim();
  if (!text) return null;

  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) return buildDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));

  const numericMatch = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (numericMatch) {
    const first = Number(numericMatch[1]);
    const second = Number(numericMatch[2]);
    const year = Number(numericMatch[3]);
    // Indian files normally use DD/MM/YYYY. Fall back to MM/DD only when the
    // first component cannot be a day.
    if (first > 12 && second <= 12) return buildDate(year, second, first);
    if (second > 12 && first <= 12) return buildDate(year, first, second);
    return buildDate(year, second, first);
  }

  const monthNameMatch = text.match(
    /^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{2,4})$/i
  );
  if (monthNameMatch) {
    const month = MONTHS[monthNameMatch[2].toLowerCase()];
    if (month) return buildDate(Number(monthNameMatch[3]), month, Number(monthNameMatch[1]));
  }

  const monthFirstMatch = text.match(
    /^([A-Za-z]{3,9})[\s-]+(\d{1,2})[\s,-]+(\d{2,4})$/i
  );
  if (monthFirstMatch) {
    const month = MONTHS[monthFirstMatch[1].toLowerCase()];
    if (month) return buildDate(Number(monthFirstMatch[3]), month, Number(monthFirstMatch[2]));
  }

  // Excel serial numbers occasionally survive as plain numbers when the cell
  // is not formatted as a date.
  if (/^\d{5}(?:\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 20_000 && serial < 80_000) {
      const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
      return buildDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
  }

  return null;
}

interface ParsedAmount {
  amount: string;
  negative: boolean;
  direction: TransactionType | null;
}

function parseAmountValue(value: string): ParsedAmount | null {
  let text = value.trim();
  if (!text) return null;

  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }

  let direction: TransactionType | null = null;
  const suffix = text.match(/\s*(cr|dr)\.?$/i);
  if (suffix) {
    direction = suffix[1].toLowerCase() === 'cr' ? 'CASH_IN' : 'CASH_OUT';
    text = text.slice(0, suffix.index).trim();
  }

  if (text.startsWith('-') || text.startsWith('−')) {
    negative = true;
    text = text.slice(1);
  }

  text = text
    .replace(/₹|inr|rs\.?|\$|,/gi, '')
    .replace(/\s+/g, '')
    .replace(/\/-$/, '')
    .replace(/[^\d.]/g, '');

  if (!text || (text.match(/\./g) || []).length > 1) return null;

  const numeric = Number(text);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const normalized = numeric.toFixed(2);
  try {
    toCents(normalized);
  } catch {
    return null;
  }

  return { amount: normalized, negative, direction };
}

function parseTransactionType(value: string): TransactionType | null {
  const normalized = tokenize(value);
  if (!normalized) return null;

  if (
    containsTokenSequence(normalized, 'cash in') ||
    containsTokenSequence(normalized, 'cashin') ||
    ['credit', 'cr', 'received', 'receive', 'deposit', 'income', 'inflow', 'receipt'].includes(
      normalized
    )
  ) {
    return 'CASH_IN';
  }

  if (
    containsTokenSequence(normalized, 'cash out') ||
    containsTokenSequence(normalized, 'cashout') ||
    ['debit', 'dr', 'paid', 'payment', 'expense', 'withdrawal', 'withdraw', 'outflow', 'spent'].includes(
      normalized
    )
  ) {
    return 'CASH_OUT';
  }

  return null;
}

function cellAt(row: RawRow, key: string | null): string {
  if (key === null) return '';
  const index = Number(key);
  if (!Number.isInteger(index) || index < 0) return '';
  return row.values[index]?.trim() ?? '';
}

function parseSheet(sheet: RawSheet, options: ImportPreviewOptions): ParsedSheet {
  if (sheet.rows.length === 0) {
    throw new ApiError(422, 'No rows were found in the file.', 'EMPTY_IMPORT_FILE');
  }

  const header = findHeader(sheet.rows);
  if (!header) {
    throw new ApiError(
      422,
      'Could not find a header row. Include columns such as Date, Particulars and Amount (or Cash In / Cash Out).',
      'IMPORT_HEADER_NOT_FOUND'
    );
  }

  const columns = buildColumns(header.headerRow);
  if (columns.length === 0) {
    throw new ApiError(422, 'The header row is empty.', 'IMPORT_HEADER_NOT_FOUND');
  }

  const mapping = validateMapping(
    mergeMapping(header.detected.mapping, options.mapping),
    columns,
    options.mode ?? header.detected.mode
  );
  const mode = options.mode ?? header.detected.mode;
  const positiveType = options.positiveType ?? 'CASH_IN';
  const dataRows = sheet.rows.slice(header.headerIndex + 1);

  if (dataRows.length > MAX_DATA_ROWS) {
    throw new ApiError(
      413,
      `This file has ${dataRows.length.toLocaleString('en-IN')} data rows. The limit is ${MAX_DATA_ROWS.toLocaleString('en-IN')} per import.`,
      'TOO_MANY_ROWS'
    );
  }

  const rows: ParsedRow[] = [];

  for (const rawRow of dataRows) {
    const rawDate = cellAt(rawRow, mapping.date);
    const rawParticulars = cellAt(rawRow, mapping.particulars);
    const rawNarration = cellAt(rawRow, mapping.narration);
    const rawType = cellAt(rawRow, mapping.type);
    const rawAmount = cellAt(rawRow, mapping.amount);
    const rawCashIn = cellAt(rawRow, mapping.cashIn);
    const rawCashOut = cellAt(rawRow, mapping.cashOut);

    const relevantValues = [
      rawDate,
      rawParticulars,
      rawNarration,
      rawType,
      rawAmount,
      rawCashIn,
      rawCashOut
    ];
    if (relevantValues.every((value) => value.length === 0)) continue;

    const errors: string[] = [];
    const date = parseDateValue(rawDate);
    if (!rawDate) errors.push('Date is required.');
    else if (!date) errors.push(`“${rawDate}” is not a recognised date.`);

    const particulars = rawParticulars.trim();
    if (!particulars) errors.push('Particulars is required.');
    else if (particulars.length > 255) errors.push('Particulars must be 255 characters or fewer.');

    const narration = rawNarration.trim();
    if (narration.length > 2000) errors.push('Narration must be 2000 characters or fewer.');

    let transactionType: TransactionType | null = null;
    let amount: string | null = null;

    if (mode === 'split') {
      const parsedIn = parseAmountValue(rawCashIn);
      const parsedOut = parseAmountValue(rawCashOut);
      const inValue = parsedIn?.amount ?? null;
      const outValue = parsedOut?.amount ?? null;

      if (inValue && outValue) {
        errors.push('Both Cash In and Cash Out have values. Use only one per row.');
      } else if (!inValue && !outValue) {
        errors.push('Enter a Cash In or Cash Out amount.');
      } else if (inValue) {
        transactionType = 'CASH_IN';
        amount = inValue;
        if (parsedIn?.negative) errors.push('Cash In amounts must be positive.');
      } else if (outValue) {
        transactionType = 'CASH_OUT';
        amount = outValue;
        if (parsedOut?.negative) errors.push('Cash Out amounts must be positive.');
      }
    } else {
      const parsedAmount = parseAmountValue(rawAmount);
      if (!rawAmount) {
        errors.push('Amount is required.');
      } else if (!parsedAmount) {
        errors.push(`“${rawAmount}” is not a valid amount.`);
      } else {
        amount = parsedAmount.amount;
        if (rawType) {
          transactionType = parseTransactionType(rawType);
          if (!transactionType) errors.push(`“${rawType}” is not a recognised type.`);
        } else if (parsedAmount.direction) {
          transactionType = parsedAmount.direction;
        } else {
          transactionType = parsedAmount.negative ? 'CASH_OUT' : positiveType;
        }
      }
    }

    rows.push({
      rowNumber: rawRow.rowNumber,
      date,
      transactionType,
      particulars,
      narration: narration || null,
      amount,
      valid: errors.length === 0,
      duplicate: false,
      errors
    });
  }

  if (rows.length === 0) {
    throw new ApiError(422, 'No transaction rows were found below the header.', 'EMPTY_IMPORT_FILE');
  }

  return {
    fileName: sheet.fileName,
    sheetName: sheet.sheetName,
    headerRow: header.headerRow.rowNumber,
    columns,
    mapping,
    mode,
    positiveType,
    totalRows: rows.length,
    rows,
    warnings: sheet.warnings
  };
}

function duplicateKey(
  date: string,
  transactionType: TransactionType,
  particulars: string,
  amount: string
): string {
  return `${date}|${transactionType}|${particulars.trim().toLowerCase()}|${amount}`;
}

async function markDuplicates(db: Db, rows: ParsedRow[]): Promise<void> {
  const validRows = rows.filter(
    (row): row is ParsedRow & { date: string; transactionType: TransactionType; amount: string } =>
      Boolean(row.valid && row.date && row.transactionType && row.amount)
  );
  if (validRows.length === 0) return;

  const dates = validRows.map((row) => row.date).sort();
  const result = await db.query<{
    transaction_date: string;
    transaction_type: TransactionType;
    particulars: string;
    amount: string;
  }>(
    `SELECT transaction_date, transaction_type, particulars, amount
     FROM transactions
     WHERE transaction_date >= $1 AND transaction_date <= $2`,
    [dates[0], dates[dates.length - 1]]
  );

  const existing = new Set(
    result.rows.map((row) =>
      duplicateKey(
        String(row.transaction_date).slice(0, 10),
        row.transaction_type,
        row.particulars,
        Number(row.amount).toFixed(2)
      )
    )
  );

  for (const row of validRows) {
    row.duplicate = existing.has(
      duplicateKey(row.date, row.transactionType, row.particulars, row.amount)
    );
  }
}

function totalsForRows(rows: ParsedRow[]): { cashIn: string; cashOut: string; net: string } {
  let inCents = 0n;
  let outCents = 0n;
  for (const row of rows) {
    if (!row.valid || !row.amount || !row.transactionType) continue;
    const cents = toCents(row.amount);
    if (row.transactionType === 'CASH_IN') inCents += cents;
    else outCents += cents;
  }
  return {
    cashIn: centsToString(inCents),
    cashOut: centsToString(outCents),
    net: centsToString(inCents - outCents)
  };
}

function previewFromParsed(parsed: ParsedSheet, skipDuplicates: boolean): ImportPreview {
  const validRows = parsed.rows.filter((row) => row.valid);
  const invalidRows = parsed.rows.filter((row) => !row.valid);
  const duplicateRows = validRows.filter((row) => row.duplicate).length;
  const dates = validRows
    .map((row) => row.date)
    .filter((date): date is string => Boolean(date))
    .sort();

  return {
    fileName: parsed.fileName,
    sheetName: parsed.sheetName,
    headerRow: parsed.headerRow,
    columns: parsed.columns,
    mapping: parsed.mapping,
    mode: parsed.mode,
    positiveType: parsed.positiveType,
    totalRows: parsed.totalRows,
    validRows: validRows.length,
    invalidRows: invalidRows.length,
    duplicateRows,
    importableRows: validRows.length - (skipDuplicates ? duplicateRows : 0),
    dateRange: dates.length > 0 ? { startDate: dates[0], endDate: dates[dates.length - 1] } : null,
    totals: totalsForRows(validRows),
    sampleRows: parsed.rows.slice(0, SAMPLE_LIMIT),
    errors: invalidRows.slice(0, ERROR_LIMIT).map((row) => ({
      rowNumber: row.rowNumber,
      messages: row.errors
    })),
    warnings: parsed.warnings
  };
}

export async function previewTransactionsImport(
  db: Db,
  input: ImportFileInput,
  options: ImportPreviewOptions & { skipDuplicates?: boolean } = {}
): Promise<ImportPreview> {
  const sheet = await readSheet(input);
  const parsed = parseSheet(sheet, options);
  await markDuplicates(db, parsed.rows);
  return previewFromParsed(parsed, options.skipDuplicates ?? true);
}

export async function importTransactions(
  db: Db,
  input: ImportFileInput,
  options: ImportCommitOptions = {}
): Promise<ImportResult> {
  const sheet = await readSheet(input);
  const parsed = parseSheet(sheet, options);
  await markDuplicates(db, parsed.rows);

  const validRows = parsed.rows.filter((row) => row.valid);
  const invalidRows = parsed.rows.filter((row) => !row.valid);
  const duplicateRows = validRows.filter((row) => row.duplicate);
  const skipDuplicates = options.skipDuplicates ?? true;

  if (invalidRows.length > 0 && !options.skipInvalid) {
    throw new ApiError(
      422,
      `${invalidRows.length} row${invalidRows.length === 1 ? '' : 's'} need attention before importing. Fix them in the file, or choose “Import valid rows only”.`,
      'IMPORT_VALIDATION_ERROR',
      {
        errors: invalidRows.slice(0, ERROR_LIMIT).map((row) => ({
          rowNumber: row.rowNumber,
          messages: row.errors
        }))
      }
    );
  }

  const rowsToInsert = validRows.filter((row) => !skipDuplicates || !row.duplicate);
  if (rowsToInsert.length === 0) {
    return {
      imported: 0,
      skippedDuplicates: skipDuplicates ? duplicateRows.length : 0,
      skippedInvalid: invalidRows.length,
      totalRows: parsed.totalRows,
      importedCashIn: '0.00',
      importedCashOut: '0.00'
    };
  }

  const placeholders: string[] = [];
  const params: unknown[] = [];
  for (const row of rowsToInsert) {
    const offset = params.length;
    placeholders.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`
    );
    params.push(
      row.transactionType,
      row.date,
      row.particulars,
      row.narration,
      row.amount
    );
  }

  const result = await db.query<{ id: string }>(
    `INSERT INTO transactions
       (transaction_type, transaction_date, particulars, narration, amount)
     VALUES ${placeholders.join(', ')}
     RETURNING id`,
    params
  );

  let inCents = 0n;
  let outCents = 0n;
  for (const row of rowsToInsert) {
    if (!row.amount || !row.transactionType) continue;
    const cents = toCents(row.amount);
    if (row.transactionType === 'CASH_IN') inCents += cents;
    else outCents += cents;
  }

  return {
    imported: result.rowCount ?? result.rows.length,
    skippedDuplicates: skipDuplicates ? duplicateRows.length : 0,
    skippedInvalid: invalidRows.length,
    totalRows: parsed.totalRows,
    importedCashIn: centsToString(inCents),
    importedCashOut: centsToString(outCents)
  };
}

export async function buildImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CashFlow';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Transactions', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });
  sheet.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Particulars', key: 'particulars', width: 30 },
    { header: 'Type', key: 'type', width: 14 },
    { header: 'Amount', key: 'amount', width: 16 },
    { header: 'Narration', key: 'narration', width: 36 }
  ];

  sheet.addRow({
    date: '2026-12-01',
    particulars: 'Client payment',
    type: 'Cash In',
    amount: 25000,
    narration: 'Invoice #101'
  });
  sheet.addRow({
    date: '2026-12-02',
    particulars: 'Office rent',
    type: 'Cash Out',
    amount: 8000,
    narration: 'December rent'
  });

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  header.alignment = { vertical: 'middle' };
  header.height = 24;

  sheet.getColumn('amount').numFmt = '#,##0.00';
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.alignment = { vertical: 'middle' };
    }
  });
  sheet.autoFilter = 'A1:E1';

  const instructions = workbook.addWorksheet('Instructions');
  instructions.columns = [{ width: 110 }];
  instructions.addRows([
    ['CashFlow import template'],
    [''],
    ['Keep the headers exactly as they are, or use common alternatives such as Description, Amt, Credit and Debit.'],
    ['Date accepts YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY and month names such as 03 Dec 2026.'],
    ['Type accepts Cash In / Cash Out, Credit / Debit, CR / DR, Received / Paid, Income / Expense.'],
    ['Amount must be greater than zero and can include ₹, commas and up to 2 decimals.'],
    ['For files with separate Cash In and Cash Out columns, leave the unused column blank on each row.'],
    ['The importer previews every row before writing anything to your database.'],
    ['Duplicate detection compares date, type, particulars and amount with existing records.']
  ]);
  instructions.getRow(1).font = { bold: true, size: 14 };
  instructions.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  instructions.eachRow((row) => {
    row.height = 22;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
