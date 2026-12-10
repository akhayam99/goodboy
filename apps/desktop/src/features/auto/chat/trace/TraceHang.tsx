import type { CSSProperties, ReactNode } from 'react';
import { useFitColumns } from '@goodboy/ui';
import { traceLineStartOf } from './traceLineStartOf';

type Props = {
  readonly children: ReactNode;
};

export const TraceHang = ({ children }: Props) => {
  const fit = useFitColumns({});
  const style: CSSProperties = {
    gridTemplateColumns: fit.template,
    columnGap: fit.gapPx,
    paddingInline: fit.edgePx,
  };
  return (
    <div data-trace-hang="" className="grid min-w-0" style={style}>
      <div
        className="flex min-w-0 flex-col gap-1"
        style={{ gridColumn: `${traceLineStartOf({ shown: fit.shown })} / -1` }}
      >
        {children}
      </div>
    </div>
  );
};
