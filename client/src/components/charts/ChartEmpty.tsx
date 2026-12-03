import { BarChart3 } from 'lucide-react';

interface ChartEmptyProps {
  height: number;
  title: string;
  description: string;
}

/** Friendly placeholder shown in place of an empty chart. */
export function ChartEmpty({ height, title, description }: ChartEmptyProps) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/30 px-6 text-center"
      style={{ height }}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-muted">
        <BarChart3 className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-[280px] text-xs leading-relaxed text-muted">{description}</p>
    </div>
  );
}
