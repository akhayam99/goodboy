import { cn, PANE_RHYTHM, Skeleton } from '@goodboy/ui';
import type { BoardLayout } from './boardLayoutOf';
import { laneColumnsOf } from './laneColumnsOf';

const SKELETON_CARDS = [3, 2, 2, 1];

type Props = {
  readonly layout: BoardLayout;
};

export const BoardSkeleton = ({ layout }: Props) => {
  const columns = laneColumnsOf({ layout });
  return (
    <div
      style={columns.style}
      className={cn(
        'grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1fr)] overflow-hidden',
        PANE_RHYTHM.board.laneGap,
        columns.className,
      )}
      role="status"
      aria-label="Loading board"
    >
      {SKELETON_CARDS.map((cards, lane) => (
        <div key={lane} className={cn('flex min-h-0 flex-col self-start', PANE_RHYTHM.board.lane)}>
          <Skeleton className="h-6 w-24 rounded-md" />
          <div className={cn('flex flex-col', PANE_RHYTHM.board.cardGap)}>
            {Array.from({ length: cards }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
