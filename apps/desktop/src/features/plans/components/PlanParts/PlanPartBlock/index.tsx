import type { ReactNode } from 'react';
import { PathList } from '@goodboy/ui';
import type { PlanPartRow } from '../../../planPartRows';

type Props = {
  readonly row: PlanPartRow;
  readonly children: ReactNode;
};

export const PlanPartBlock = ({ row, children }: Props) => (
  <div
    data-testid="plan-part-block"
    data-plan-part-block={String(row.index + 1)}
    className="flex min-w-0 flex-col gap-1 rounded-md border border-border-soft"
  >
    {children}
    {row.touches.length === 0 ? (
      <p className="px-3 pb-2 text-meta text-faint-foreground">Lists no files</p>
    ) : (
      <div className="min-w-0 px-3 pb-2">
        <PathList paths={row.touches} label={`Part ${row.index + 1} touches`} />
      </div>
    )}
  </div>
);
