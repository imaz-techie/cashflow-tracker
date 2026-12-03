import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { Db } from '../db';
import { getSettings } from './settings.service';
import {
  getDailyBalanceRows,
  getHistoricalBalance,
  getMonthlySummary
} from './analytics.service';
import {
  buildRunningBalances,
  listAllTransactions,
  type Transaction,
  type TransactionType
} from './transactions.service';
import { balanceBefore } from './settings.service';
import { centsToString, toSignedCents } from '../lib/money';
import type { ExportQuery } from '../validation';

export interface ReportColumn {
  header: string;
  width: number; // relative width
  align?: 'left' | 'right' | 'center';
  type?: 'text' | 'money' | 'date' | 'int';
}

export interface ReportDocument {
  title: string;
  subtitle: string;
  periodLabel: string;
  generatedAt: Date;
  summary: Array<{ label: string; value: string; tone?: 'positive' | 'negative' }>;
  columns: ReportColumn[];
  rows: Array<Array<string | number | null>>;
  totals?: Array<{ label: string; value: string }>;
  note?: string;
  filenameBase: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateLabel(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return `${String(day).padStart(2, '0')} ${MONTHS[month - 1]} ${year}`;
}

function formatMonthLabel(value: string): string {
  const [year, month] = value.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

const inr = (value: string | number): string => {
  const numeric = Number(value);
  return numeric.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

function typeLabel(type: TransactionType): string {
  return type === 'CASH_IN' ? 'Cash In' : 'Cash Out';
}

function reportTitle(report: ExportQuery['report']): string {
  switch (report) {
    case 'cash-in':
      return 'Cash In Report';
    case 'cash-out':
      return 'Cash Out Report';
    case 'monthly':
      return 'Monthly Summary Report';
    case 'balance':
      return 'Date-wise Balance Report';
    default:
      return 'Complete Transaction Report';
  }
}

function reportSubtitle(report: ExportQuery['report']): string {
  switch (report) {
    case 'cash-in':
      return 'All incoming cash transactions for the selected period';
    case 'cash-out':
      return 'All outgoing cash transactions for the selected period';
    case 'monthly':
      return 'Month-by-month cash flow and closing balances';
    case 'balance':
      return 'Daily opening and closing balances for the selected period';
    default:
      return 'Unified record of every cash movement for the selected period';
  }
}

export async function buildReportDocument(
  db: Db,
  query: ExportQuery
): Promise<ReportDocument> {
  const settings = await getSettings(db);
  const openingBalance = await balanceBefore(db, query.startDate);
  const historical = await getHistoricalBalance(db, query.endDate);
  const generatedAt = new Date();
  const periodLabel = `${formatDateLabel(query.startDate)} — ${formatDateLabel(query.endDate)}`;
  const base = {
    title: reportTitle(query.report),
    subtitle: reportSubtitle(query.report),
    periodLabel,
    generatedAt,
    filenameBase: `cashflow-${query.report}-${query.startDate}-to-${query.endDate}`
  };

  if (query.report === 'monthly') {
    const monthly = await getMonthlySummary(db, query.startDate, query.endDate);
    return {
      ...base,
      summary: [
        { label: 'Total Cash In', value: `₹${inr(monthly.totals.cashIn)}`, tone: 'positive' },
        { label: 'Total Cash Out', value: `₹${inr(monthly.totals.cashOut)}`, tone: 'negative' },
        { label: 'Net Cash Flow', value: `₹${inr(monthly.totals.netFlow)}` },
        { label: 'Closing Balance', value: `₹${inr(monthly.closingBalance)}` }
      ],
      columns: [
        { header: 'Month', width: 1.3, type: 'text' },
        { header: 'Cash In (₹)', width: 1, align: 'right', type: 'money' },
        { header: 'Cash Out (₹)', width: 1, align: 'right', type: 'money' },
        { header: 'Net Flow (₹)', width: 1, align: 'right', type: 'money' },
        { header: 'Closing Balance (₹)', width: 1.2, align: 'right', type: 'money' },
        { header: 'Txns', width: 0.5, align: 'right', type: 'int' }
      ],
      rows: monthly.months.map((month) => [
        formatMonthLabel(month.month),
        Number(month.cashIn),
        Number(month.cashOut),
        Number(month.netFlow),
        Number(month.closingBalance),
        month.transactionCount
      ]),
      totals: [
        { label: 'Opening Balance', value: `₹${inr(monthly.openingBalance)}` },
        { label: 'Total Cash In', value: `₹${inr(monthly.totals.cashIn)}` },
        { label: 'Total Cash Out', value: `₹${inr(monthly.totals.cashOut)}` },
        { label: 'Net Cash Flow', value: `₹${inr(monthly.totals.netFlow)}` },
        { label: 'Closing Balance', value: `₹${inr(monthly.closingBalance)}` }
      ],
      note: `Opening balance of ₹${inr(monthly.openingBalance)} is carried into the period.`
    };
  }

  if (query.report === 'balance') {
    const daily = await getDailyBalanceRows(db, query.startDate, query.endDate);
    return {
      ...base,
      summary: [
        { label: 'Opening Balance', value: `₹${inr(daily.openingBalance)}` },
        { label: 'Closing Balance', value: `₹${inr(daily.closingBalance)}` },
        { label: 'Active Days', value: String(daily.rows.length) },
        { label: 'Transactions', value: String(historical.transactionCount) }
      ],
      columns: [
        { header: 'Date', width: 1, type: 'date' },
        { header: 'Opening Balance (₹)', width: 1.2, align: 'right', type: 'money' },
        { header: 'Cash In (₹)', width: 1, align: 'right', type: 'money' },
        { header: 'Cash Out (₹)', width: 1, align: 'right', type: 'money' },
        { header: 'Closing Balance (₹)', width: 1.2, align: 'right', type: 'money' },
        { header: 'Txns', width: 0.5, align: 'right', type: 'int' }
      ],
      rows: daily.rows.map((row) => [
        formatDateLabel(row.date),
        Number(row.openingBalance),
        Number(row.cashIn),
        Number(row.cashOut),
        Number(row.closingBalance),
        row.transactionCount
      ]),
      totals: [
        { label: 'Period Opening Balance', value: `₹${inr(daily.openingBalance)}` },
        { label: 'Period Closing Balance', value: `₹${inr(daily.closingBalance)}` }
      ],
      note: 'Closing balance includes the opening balance and all transactions on or before each date.'
    };
  }

  const type: TransactionType | undefined =
    query.report === 'cash-in' ? 'CASH_IN' : query.report === 'cash-out' ? 'CASH_OUT' : undefined;
  const { items, totals } = await listAllTransactions(db, {
    transactionType: type,
    startDate: query.startDate,
    endDate: query.endDate
  });

  const runningMap = await buildRunningBalances(db, settings.openingBalance);
  const includeType = query.report === 'all';
  const includeGcn = query.report !== 'cash-in';
  const signedAmounts = query.report === 'all';

  const columns: ReportColumn[] = [
    { header: 'S.No', width: 0.45, align: 'center', type: 'int' },
    { header: 'Date', width: 0.95, type: 'date' }
  ];
  if (includeType) columns.push({ header: 'Type', width: 0.75, type: 'text' });
  columns.push({ header: 'Particulars', width: 1.45, type: 'text' });
  if (includeGcn) columns.push({ header: 'GCN No.', width: 0.9, type: 'text' });
  columns.push(
    { header: 'Narration', width: 1.7, type: 'text' },
    { header: 'Amount (₹)', width: 1.05, align: 'right', type: 'money' },
    { header: 'Balance (₹)', width: 1.1, align: 'right', type: 'money' }
  );

  const rows = items.map((transaction: Transaction, index: number) => {
    const amount = Number(transaction.amount);
    const displayAmount =
      signedAmounts && transaction.transactionType === 'CASH_OUT' ? -amount : amount;
    const row: Array<string | number | null> = [
      index + 1,
      formatDateLabel(transaction.date)
    ];
    if (includeType) row.push(typeLabel(transaction.transactionType));
    row.push(cleanCellText(transaction.particulars));
    if (includeGcn) row.push(cleanCellText(transaction.gcnNumber));
    row.push(cleanCellText(transaction.narration));
    row.push(displayAmount);
    row.push(Number(runningMap.get(transaction.id.toLowerCase()) ?? amount));
    return row;
  });

  return {
    ...base,
    summary: [
      { label: 'Total Cash In', value: `₹${inr(totals.cashIn)}`, tone: 'positive' },
      { label: 'Total Cash Out', value: `₹${inr(totals.cashOut)}`, tone: 'negative' },
      {
        label: 'Net Movement',
        value: `₹${inr(centsToString(toSignedCents(totals.cashIn) - toSignedCents(totals.cashOut)))}`
      },
      { label: 'Closing Balance', value: `₹${inr(historical.closingBalance)}` }
    ],
    columns,
    rows,
    totals: [
      { label: 'Opening Balance (before period)', value: `₹${inr(openingBalance)}` },
      { label: 'Total Cash In', value: `₹${inr(totals.cashIn)}` },
      { label: 'Total Cash Out', value: `₹${inr(totals.cashOut)}` },
      { label: 'Closing Balance', value: `₹${inr(historical.closingBalance)}` }
    ],
    note: signedAmounts
      ? 'Cash In amounts are positive and Cash Out amounts are negative. Balances include the opening balance.'
      : 'Amounts are shown in Indian Rupees (INR). Balances include the configured opening balance.'
  };
}

/** Collapse whitespace/newlines so table cells stay on one clear line. */
function cleanCellText(value: string | null | undefined): string {
  const text = String(value ?? '')
    .replace(/\r\n|\r|\n/g, ' · ')
    .replace(/\s+/g, ' ')
    .replace(/(?: · )+/g, ' · ')
    .trim();
  return text || '—';
}

/* -------------------------------------------------------------------------- */
/* Excel                                                                      */
/* -------------------------------------------------------------------------- */

const ARGB = {
  brandDark: 'FF064E3B',
  brand: 'FF059669',
  brandSoft: 'FFECFDF5',
  line: 'FFE2E8F0',
  ink: 'FF0F172A',
  muted: 'FF64748B',
  white: 'FFFFFFFF',
  stripe: 'FFF8FAFC'
};

const MONEY_FORMAT = '"₹"#,##0.00;[Red]-"₹"#,##0.00';

export async function renderExcel(doc: ReportDocument): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CashFlow';
  workbook.created = doc.generatedAt;
  const sheet = workbook.addWorksheet('Report', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
    views: [{ state: 'frozen', ySplit: 0 }]
  });

  const columnCount = doc.columns.length;
  const totalWidth = doc.columns.reduce((sum, column) => sum + column.width, 0);
  sheet.columns = doc.columns.map((column) => ({
    width: Math.max(12, Math.round((column.width / totalWidth) * 110))
  }));

  sheet.getRow(1).height = 34;
  sheet.mergeCells(1, 1, 1, columnCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = 'CashFlow';
  titleCell.font = { size: 18, bold: true, color: { argb: ARGB.white }, name: 'Calibri' };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.brandDark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  sheet.mergeCells(2, 1, 2, columnCount);
  sheet.getCell(2, 1).value = doc.title;
  sheet.getCell(2, 1).font = { size: 13, bold: true, color: { argb: ARGB.ink } };
  sheet.getRow(2).height = 24;

  sheet.mergeCells(3, 1, 3, columnCount);
  sheet.getCell(3, 1).value = doc.subtitle;
  sheet.getCell(3, 1).font = { size: 10, color: { argb: ARGB.muted } };

  sheet.mergeCells(4, 1, 4, columnCount);
  sheet.getCell(4, 1).value = `Period: ${doc.periodLabel}     •     Generated: ${formatDateLabel(
    doc.generatedAt.toISOString().slice(0, 10)
  )} at ${doc.generatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
  sheet.getCell(4, 1).font = { size: 10, color: { argb: ARGB.muted } };
  sheet.getRow(4).height = 20;

  // Summary cards
  let rowCursor = 6;
  const summaryEntries = doc.summary;
  const perRow = columnCount >= 8 ? 4 : columnCount >= 6 ? 3 : 2;
  for (let index = 0; index < summaryEntries.length; index += perRow) {
    const slice = summaryEntries.slice(index, index + perRow);
    slice.forEach((entry, columnIndex) => {
      const col = columnIndex * 2 + 1;
      if (col > columnCount) return;
      sheet.mergeCells(rowCursor, col, rowCursor, Math.min(col + 1, columnCount));
      const labelCell = sheet.getCell(rowCursor, col);
      labelCell.value = entry.label;
      labelCell.font = { size: 9, color: { argb: ARGB.muted } };
      labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.brandSoft } };
      labelCell.border = {
        top: { style: 'thin', color: { argb: ARGB.line } },
        left: { style: 'thin', color: { argb: ARGB.line } },
        right: { style: 'thin', color: { argb: ARGB.line } }
      };
      sheet.mergeCells(rowCursor + 1, col, rowCursor + 1, Math.min(col + 1, columnCount));
      const valueCell = sheet.getCell(rowCursor + 1, col);
      valueCell.value = entry.value;
      valueCell.font = {
        size: 12,
        bold: true,
        color: {
          argb:
            entry.tone === 'negative'
              ? 'FFDC2626'
              : entry.tone === 'positive'
                ? ARGB.brand
                : ARGB.ink
        }
      };
      valueCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.white } };
      valueCell.border = {
        left: { style: 'thin', color: { argb: ARGB.line } },
        right: { style: 'thin', color: { argb: ARGB.line } },
        bottom: { style: 'thin', color: { argb: ARGB.line } }
      };
      valueCell.alignment = { vertical: 'middle' };
    });
    rowCursor += 3;
  }

  rowCursor += 1;
  const headerRowIndex = rowCursor;
  const headerRow = sheet.getRow(headerRowIndex);
  headerRow.height = 24;
  doc.columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.font = { size: 10, bold: true, color: { argb: ARGB.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.brand } };
    cell.alignment = { vertical: 'middle', horizontal: column.align ?? 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: ARGB.brandDark } }
    };
  });
  sheet.views = [{ state: 'frozen', ySplit: headerRowIndex }];

  doc.rows.forEach((values, rowIndex) => {
    const row = sheet.addRow(
      values.map((value, columnIndex) => {
        const column = doc.columns[columnIndex];
        if (column?.type === 'text' || column?.type === 'date') {
          return cleanCellText(value == null ? '' : String(value));
        }
        return value;
      })
    );
    row.height = 22;
    values.forEach((value, columnIndex) => {
      const column = doc.columns[columnIndex];
      const cell = row.getCell(columnIndex + 1);
      const isNegativeMoney = column.type === 'money' && typeof value === 'number' && value < 0;
      cell.font = {
        size: 10,
        color: { argb: isNegativeMoney ? 'FFDC2626' : ARGB.ink }
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: column.align ?? 'left',
        wrapText: column.header === 'Narration' || column.header === 'Particulars'
      };
      if (column.type === 'money' && typeof value === 'number') {
        cell.numFmt = MONEY_FORMAT;
      }
      if (rowIndex % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.stripe } };
      }
      cell.border = {
        top: { style: 'thin', color: { argb: ARGB.line } },
        left: { style: 'thin', color: { argb: ARGB.line } },
        right: { style: 'thin', color: { argb: ARGB.line } },
        bottom: { style: 'thin', color: { argb: ARGB.line } }
      };
    });
  });

  // Also border the header cells for a consistent table look.
  doc.columns.forEach((_column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.border = {
      top: { style: 'thin', color: { argb: ARGB.brandDark } },
      left: { style: 'thin', color: { argb: ARGB.brandDark } },
      right: { style: 'thin', color: { argb: ARGB.brandDark } },
      bottom: { style: 'thin', color: { argb: ARGB.brandDark } }
    };
  });

  // Totals block
  rowCursor = headerRowIndex + doc.rows.length + 2;
  if (doc.totals?.length) {
    doc.totals.forEach((total) => {
      sheet.mergeCells(rowCursor, 1, rowCursor, Math.max(1, columnCount - 2));
      const labelCell = sheet.getCell(rowCursor, 1);
      labelCell.value = total.label;
      labelCell.font = { bold: true, size: 10, color: { argb: ARGB.muted } };
      const valueCell = sheet.getCell(rowCursor, columnCount);
      valueCell.value = total.value;
      valueCell.font = { bold: true, size: 11, color: { argb: ARGB.ink } };
      valueCell.alignment = { horizontal: 'right' };
      rowCursor += 1;
    });
  }

  if (doc.note) {
    rowCursor += 1;
    sheet.mergeCells(rowCursor, 1, rowCursor, columnCount);
    const noteCell = sheet.getCell(rowCursor, 1);
    noteCell.value = doc.note;
    noteCell.font = { size: 9, italic: true, color: { argb: ARGB.muted } };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/* -------------------------------------------------------------------------- */
/* PDF                                                                        */
/* -------------------------------------------------------------------------- */

const PDF_COLORS = {
  brandDark: '#064E3B',
  brand: '#059669',
  brandSoft: '#ECFDF5',
  ink: '#0F172A',
  muted: '#64748B',
  line: '#CBD5E1',
  white: '#FFFFFF',
  negative: '#DC2626',
  stripe: '#F8FAFC'
};

function moneyText(value: unknown): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return String(value ?? '');
  // Helvetica has no rupee glyph — use Rs. for a clean, consistent PDF table.
  return `Rs. ${inr(numeric)}`;
}

function formatPdfCell(value: unknown, column: ReportColumn): string {
  if (column.type === 'money') return moneyText(value);
  if (column.type === 'int') return String(value ?? 0);
  return cleanCellText(value == null ? '' : String(value));
}

export async function renderPdf(doc: ReportDocument): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const useLandscape = doc.columns.length >= 6;
      const pdf = new PDFDocument({
        size: 'A4',
        layout: useLandscape ? 'landscape' : 'portrait',
        margin: 36,
        bufferPages: true,
        info: { Title: doc.title, Author: 'CashFlow', Subject: doc.periodLabel }
      });
      const chunks: Buffer[] = [];
      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      const pageWidth = pdf.page.width;
      const pageHeight = pdf.page.height;
      const left = 36;
      const contentWidth = pageWidth - left * 2;
      const bottomLimit = pageHeight - 48;
      const headerHeight = 22;
      const minRowHeight = 18;
      const cellPadX = 6;
      const cellPadY = 5;
      const fontSize = useLandscape ? 8 : 7.5;

      const totalWeight = doc.columns.reduce((sum, column) => sum + column.width, 0);
      const colWidths = doc.columns.map((column) => (column.width / totalWeight) * contentWidth);
      const colX = colWidths.reduce<number[]>((positions, _width, index) => {
        positions.push(index === 0 ? left : positions[index - 1] + colWidths[index - 1]);
        return positions;
      }, []);

      const drawHeaderBanner = () => {
        pdf.rect(0, 0, pageWidth, 72).fill(PDF_COLORS.brandDark);
        pdf.fillColor(PDF_COLORS.white).font('Helvetica-Bold').fontSize(18).text('CashFlow', left, 20);
        pdf
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#A7F3D0')
          .text('CASH FLOW & EXPENSE TRACKER', left, 44, { characterSpacing: 1.1 });
        pdf
          .font('Helvetica-Bold')
          .fontSize(12)
          .fillColor(PDF_COLORS.white)
          .text(doc.title, left, 20, { width: contentWidth, align: 'right' });
        pdf
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#D1FAE5')
          .text(doc.periodLabel, left, 42, { width: contentWidth, align: 'right' });
      };

      const drawTableHeader = (y: number): number => {
        pdf.rect(left, y, contentWidth, headerHeight).fill(PDF_COLORS.brand);
        pdf
          .rect(left, y, contentWidth, headerHeight)
          .lineWidth(0.8)
          .strokeColor(PDF_COLORS.brandDark)
          .stroke();

        doc.columns.forEach((column, index) => {
          const x = colX[index];
          const width = colWidths[index];
          pdf
            .moveTo(x, y)
            .lineTo(x, y + headerHeight)
            .strokeColor(PDF_COLORS.brandDark)
            .lineWidth(0.6)
            .stroke();
          pdf
            .fillColor(PDF_COLORS.white)
            .font('Helvetica-Bold')
            .fontSize(fontSize)
            .text(column.header, x + cellPadX, y + 6, {
              width: width - cellPadX * 2,
              align: column.align ?? 'left',
              lineBreak: false
            });
        });
        return y + headerHeight;
      };

      const measureRowHeight = (values: Array<string | number | null>): number => {
        let tallest = minRowHeight;
        values.forEach((value, columnIndex) => {
          const column = doc.columns[columnIndex];
          const text = formatPdfCell(value, column);
          const width = colWidths[columnIndex] - cellPadX * 2;
          pdf.font('Helvetica').fontSize(fontSize);
          const height = pdf.heightOfString(text, {
            width,
            align: column.align ?? 'left'
          });
          tallest = Math.max(tallest, Math.min(44, Math.ceil(height + cellPadY * 2)));
        });
        return tallest;
      };

      const drawDataRow = (
        values: Array<string | number | null>,
        y: number,
        rowIndex: number
      ): number => {
        const rowHeight = measureRowHeight(values);
        if (rowIndex % 2 === 1) {
          pdf.rect(left, y, contentWidth, rowHeight).fill(PDF_COLORS.stripe);
        }

        pdf
          .rect(left, y, contentWidth, rowHeight)
          .lineWidth(0.5)
          .strokeColor(PDF_COLORS.line)
          .stroke();

        values.forEach((value, columnIndex) => {
          const column = doc.columns[columnIndex];
          const x = colX[columnIndex];
          const width = colWidths[columnIndex];
          const text = formatPdfCell(value, column);
          const isNegative = column.type === 'money' && Number(value) < 0;

          pdf
            .moveTo(x, y)
            .lineTo(x, y + rowHeight)
            .strokeColor(PDF_COLORS.line)
            .lineWidth(0.5)
            .stroke();

          pdf
            .fillColor(isNegative ? PDF_COLORS.negative : PDF_COLORS.ink)
            .font('Helvetica')
            .fontSize(fontSize)
            .text(text, x + cellPadX, y + cellPadY, {
              width: width - cellPadX * 2,
              align: column.align ?? 'left',
              height: rowHeight - cellPadY * 2,
              ellipsis: true
            });
        });

        return y + rowHeight;
      };

      drawHeaderBanner();
      let cursorY = 88;

      pdf
        .fillColor(PDF_COLORS.muted)
        .font('Helvetica')
        .fontSize(9)
        .text(doc.subtitle, left, cursorY, { width: contentWidth });
      cursorY = pdf.y + 4;
      pdf.text(
        `Generated on ${formatDateLabel(doc.generatedAt.toISOString().slice(0, 10))} at ${doc.generatedAt.toLocaleTimeString(
          'en-IN',
          { hour: '2-digit', minute: '2-digit' }
        )}`,
        left,
        cursorY,
        { width: contentWidth }
      );
      cursorY = pdf.y + 12;

      // Summary cards in a compact 4-up row on landscape, 2-up on portrait.
      const cardsPerRow = useLandscape ? Math.min(4, doc.summary.length) : 2;
      const cardGap = 8;
      const cardWidth = (contentWidth - cardGap * (cardsPerRow - 1)) / cardsPerRow;
      const cardHeight = 40;
      doc.summary.forEach((entry, index) => {
        const col = index % cardsPerRow;
        const row = Math.floor(index / cardsPerRow);
        const x = left + col * (cardWidth + cardGap);
        const y = cursorY + row * (cardHeight + cardGap);
        pdf
          .roundedRect(x, y, cardWidth, cardHeight, 5)
          .fillAndStroke(PDF_COLORS.brandSoft, PDF_COLORS.line);
        pdf
          .fillColor(PDF_COLORS.muted)
          .font('Helvetica')
          .fontSize(7)
          .text(entry.label.toUpperCase(), x + 8, y + 7, {
            width: cardWidth - 16,
            lineBreak: false
          });
        pdf
          .fillColor(
            entry.tone === 'negative'
              ? PDF_COLORS.negative
              : entry.tone === 'positive'
                ? PDF_COLORS.brand
                : PDF_COLORS.ink
          )
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(entry.value.replace('₹', 'Rs. '), x + 8, y + 20, {
            width: cardWidth - 16,
            lineBreak: false
          });
      });
      const summaryRows = Math.ceil(doc.summary.length / cardsPerRow);
      cursorY += summaryRows * (cardHeight + cardGap) + 10;

      cursorY = drawTableHeader(cursorY);

      if (doc.rows.length === 0) {
        pdf
          .rect(left, cursorY, contentWidth, 36)
          .lineWidth(0.5)
          .strokeColor(PDF_COLORS.line)
          .stroke();
        pdf
          .fillColor(PDF_COLORS.muted)
          .font('Helvetica-Oblique')
          .fontSize(10)
          .text('No records found for the selected period.', left, cursorY + 12, {
            width: contentWidth,
            align: 'center'
          });
        cursorY += 48;
      } else {
        doc.rows.forEach((values, rowIndex) => {
          const nextHeight = measureRowHeight(values);
          if (cursorY + nextHeight > bottomLimit) {
            pdf.addPage({
              size: 'A4',
              layout: useLandscape ? 'landscape' : 'portrait'
            });
            cursorY = drawTableHeader(36);
          }
          cursorY = drawDataRow(values, cursorY, rowIndex);
        });
      }

      if (doc.totals?.length) {
        const totalsBlock = 28 + doc.totals.length * 16;
        if (cursorY + totalsBlock > bottomLimit) {
          pdf.addPage({
            size: 'A4',
            layout: useLandscape ? 'landscape' : 'portrait'
          });
          cursorY = 36;
        }
        cursorY += 14;
        pdf
          .fillColor(PDF_COLORS.ink)
          .font('Helvetica-Bold')
          .fontSize(10)
          .text('Period Summary', left, cursorY);
        cursorY += 16;

        doc.totals.forEach((total) => {
          pdf
            .rect(left, cursorY, contentWidth, 16)
            .fillAndStroke(PDF_COLORS.stripe, PDF_COLORS.line);
          pdf
            .fillColor(PDF_COLORS.muted)
            .font('Helvetica')
            .fontSize(8)
            .text(total.label, left + 8, cursorY + 4, {
              width: contentWidth * 0.55,
              lineBreak: false
            });
          pdf
            .fillColor(PDF_COLORS.ink)
            .font('Helvetica-Bold')
            .fontSize(8)
            .text(total.value.replace('₹', 'Rs. '), left, cursorY + 4, {
              width: contentWidth - 8,
              align: 'right',
              lineBreak: false
            });
          cursorY += 16;
        });
      }

      if (doc.note) {
        if (cursorY + 28 > bottomLimit) {
          pdf.addPage({
            size: 'A4',
            layout: useLandscape ? 'landscape' : 'portrait'
          });
          cursorY = 36;
        }
        cursorY += 10;
        pdf
          .fillColor(PDF_COLORS.muted)
          .font('Helvetica-Oblique')
          .fontSize(7.5)
          .text(doc.note, left, cursorY, { width: contentWidth });
      }

      const range = pdf.bufferedPageRange();
      for (let index = 0; index < range.count; index += 1) {
        pdf.switchToPage(range.start + index);
        const footerY = pdf.page.height - 28;
        pdf
          .fillColor(PDF_COLORS.muted)
          .font('Helvetica')
          .fontSize(7.5)
          .text('Generated by CashFlow — amounts in INR', left, footerY, {
            width: contentWidth / 2,
            lineBreak: false
          });
        pdf.text(`Page ${index + 1} of ${range.count}`, left + contentWidth / 2, footerY, {
          width: contentWidth / 2,
          align: 'right',
          lineBreak: false
        });
      }

      pdf.end();
    } catch (error) {
      reject(error as Error);
    }
  });
}

export async function generateReport(
  db: Db,
  query: ExportQuery
): Promise<{ buffer: Buffer; filename: string; contentType: string }> {
  const doc = await buildReportDocument(db, query);
  if (query.format === 'pdf') {
    return {
      buffer: await renderPdf(doc),
      filename: `${doc.filenameBase}.pdf`,
      contentType: 'application/pdf'
    };
  }
  return {
    buffer: await renderExcel(doc),
    filename: `${doc.filenameBase}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  };
}
