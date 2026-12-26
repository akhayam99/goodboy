import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { DiffCommentSide } from '@goodboy/types';

type Props = {
  readonly node: ReactNode;
  readonly side: DiffCommentSide;
  readonly rowIndex: number;
  readonly isSplit: boolean;
  readonly columns: string;
};

export const DiffBlockRow = ({ node, side, rowIndex, isSplit, columns }: Props) => (
  <div
    role="row"
    aria-rowindex={rowIndex}
    data-block-side={side}
    className={cn('grid py-2', columns)}
  >
    <div
      role="gridcell"
      data-slot="diff-line-block"
      data-span={isSplit ? 'both' : 'code'}
      className={cn(
        'min-w-0 pr-3 [overflow-wrap:anywhere]',
        isSplit ? 'col-[2/-1]' : 'col-start-4',
      )}
    >
      {node}
    </div>
  </div>
);
