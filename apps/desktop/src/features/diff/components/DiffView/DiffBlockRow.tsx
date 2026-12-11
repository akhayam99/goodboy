import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { DiffCommentSide } from '@goodboy/types';

type Props = {
  readonly node: ReactNode;
  readonly side: DiffCommentSide;
  readonly rowIndex: number;
  readonly isSplit: boolean;
  readonly isPinned: boolean;
  readonly columns: string;
};

const PINNED_CELL =
  'col-start-4 min-w-0 sticky left-[112px] w-[calc(100cqw-112px)] pr-3 [contain:inline-size] overflow-x-clip';

export const DiffBlockRow = ({ node, side, rowIndex, isSplit, isPinned, columns }: Props) => (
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
      data-pinned={isPinned}
      data-text-wrap="always"
      className={cn(
        '[overflow-wrap:anywhere]',
        isPinned ? PINNED_CELL : cn('min-w-0 pr-3', isSplit ? 'col-[2/-1]' : 'col-start-4'),
      )}
    >
      {node}
    </div>
  </div>
);
