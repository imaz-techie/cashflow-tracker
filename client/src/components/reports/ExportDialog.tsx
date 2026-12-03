import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Download } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Select } from '../ui/Input';
import { api, ApiError } from '../../lib/api';
import { formatRangeLabel, type DateRange } from '../../lib/dates';
import type { ExportFormat, ExportReportType } from '../../types';
import { cn } from '../../lib/cn';

const REPORTS: Array<{ value: ExportReportType; label: string; description: string }> = [
  { value: 'all', label: 'Complete transaction report', description: 'Every cash in and cash out' },
  { value: 'cash-in', label: 'Cash In report', description: 'Incoming cash only' },
  { value: 'cash-out', label: 'Cash Out report', description: 'Outgoing cash only' },
  { value: 'monthly', label: 'Monthly summary report', description: 'Month-wise net flow & balances' },
  { value: 'balance', label: 'Date-wise balance report', description: 'Daily opening & closing balances' }
];

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  range: DateRange;
  defaultReport?: ExportReportType;
  title?: string;
}

export function ExportDialog({
  open,
  onClose,
  range,
  defaultReport = 'all',
  title = 'Export report'
}: ExportDialogProps) {
  const [report, setReport] = useState<ExportReportType>(defaultReport);
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReport(defaultReport);
    setFormat('xlsx');
  }, [open, defaultReport]);

  const handleExport = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const filename = await api.downloadReport({
        report,
        format,
        startDate: range.startDate,
        endDate: range.endDate
      });
      toast.success(`Export ready — ${filename}`);
      onClose();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not generate the report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={`Only records from ${formatRangeLabel(range)} are included.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleExport} loading={loading} icon={<Download />}>
            Export {format === 'xlsx' ? 'Excel' : 'PDF'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Select
          label="Report type"
          value={report}
          onChange={(event) => setReport(event.target.value as ExportReportType)}
        >
          {REPORTS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label} — {item.description}
            </option>
          ))}
        </Select>

        <div>
          <p className="mb-2 text-xs font-medium text-ink">File format</p>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                {
                  value: 'xlsx' as const,
                  label: 'Excel workbook',
                  hint: '.xlsx · formatted tables',
                  icon: FileSpreadsheet,
                  color: 'text-brand-600 dark:text-brand-400'
                },
                {
                  value: 'pdf' as const,
                  label: 'PDF document',
                  hint: '.pdf · print ready',
                  icon: FileText,
                  color: 'text-rose-500'
                }
              ] as const
            ).map((option) => {
              const active = format === option.value;
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormat(option.value)}
                  className={cn(
                    'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition',
                    active
                      ? 'border-brand-500/50 bg-brand-500/[0.06] ring-2 ring-brand-500/10'
                      : 'border-line bg-canvas/40 hover:border-muted/30'
                  )}
                  aria-pressed={active}
                >
                  <Icon className={cn('h-5 w-5', option.color)} />
                  <span>
                    <span className="block text-xs font-semibold text-ink">{option.label}</span>
                    <span className="mt-0.5 block text-[10px] text-muted">{option.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-canvas/50 p-3.5 text-[11px] leading-relaxed text-muted">
          Exports include the selected period, all transaction details, period totals and the
          closing available balance, plus the report generation date.
        </div>
      </div>
    </Modal>
  );
}
