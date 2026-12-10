import { useMemo, useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { useGridWidth } from '../ListGrid/useGridWidth';
import { FitColumnsContext } from './fitColumnsContext';
import { fitColumnsOf, type FitColumn } from './fitColumnsOf';

const DEFAULT_GAP_PX = 8;
const DEFAULT_EDGE_PX = 8;

export type FitColumnsProps = {
  readonly columns: ReadonlyArray<FitColumn>;
  readonly children: ReactNode;
  readonly gapPx?: number;
  readonly edgePx?: number;
  readonly className?: string;
  readonly isSelecting?: boolean;
};

export const FitColumns = ({
  columns,
  children,
  gapPx = DEFAULT_GAP_PX,
  edgePx = DEFAULT_EDGE_PX,
  className,
  isSelecting,
}: FitColumnsProps) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const measured = useGridWidth({ ref, isWatched: true });
  const width = measured > 0 ? measured : null;
  const value = useMemo(() => {
    const keys = fitColumnsOf({ columns, width, gapPx, edgePx });
    const shown = new Set(keys);
    const template = columns
      .filter((column) => shown.has(column.key))
      .map((column) => column.track)
      .join(' ');
    return { shown, template, gapPx, edgePx };
  }, [columns, width, gapPx, edgePx]);

  return (
    <FitColumnsContext.Provider value={value}>
      <div
        ref={ref}
        data-fit-columns
        data-selecting={isSelecting}
        className={cn('flex min-w-0 flex-col', className)}
      >
        {children}
      </div>
    </FitColumnsContext.Provider>
  );
};
