import type { CSSProperties, ReactNode } from 'react';
import { FitRow, cn, useFitColumns } from '@goodboy/ui';
import { traceCellClassOf } from './traceCellClassOf';
import { TRACE_COLUMNS, type TraceColumnKey } from './traceColumns';
import { traceLineStartOf } from './traceLineStartOf';

type Props = {
  readonly cells: Readonly<Partial<Record<TraceColumnKey, ReactNode>>>;
  readonly isLineWide?: boolean;
};

export const TraceGridRow = ({ cells, isLineWide = false }: Props) => {
  const fit = useFitColumns({});
  const columns = TRACE_COLUMNS.filter((column) => fit.shown.has(column.key));
  const lineIndex = columns.findIndex((column) => column.key === 'line');
  const visible = isLineWide ? columns.slice(0, lineIndex + 1) : columns;
  return (
    <FitRow className="text-meta">
      {visible.map((column) => {
        const style: CSSProperties | undefined =
          isLineWide && column.key === 'line'
            ? { gridColumn: `${traceLineStartOf({ shown: fit.shown })} / -1` }
            : undefined;
        return (
          <span
            key={column.key}
            data-trace-cell={column.key}
            style={style}
            className={cn(traceCellClassOf({ key: column.key }))}
          >
            {cells[column.key]}
          </span>
        );
      })}
    </FitRow>
  );
};
