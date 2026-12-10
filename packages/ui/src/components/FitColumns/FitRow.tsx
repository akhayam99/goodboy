import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../cn';
import { useFitColumns } from '../../useFitColumns';

export type FitRowProps = {
  readonly children: ReactNode;
  readonly className?: string;
  readonly minHeight?: number;
};

export const FitRow = ({ children, className, minHeight = 32 }: FitRowProps) => {
  const fit = useFitColumns({});
  const style: CSSProperties = {
    gridTemplateColumns: fit.template,
    columnGap: fit.gapPx,
    paddingInline: fit.edgePx,
    minHeight,
  };
  return (
    <div data-fit-row className={cn('grid min-w-0 items-center', className)} style={style}>
      {children}
    </div>
  );
};
