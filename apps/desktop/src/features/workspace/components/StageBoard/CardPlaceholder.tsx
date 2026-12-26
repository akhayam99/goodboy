import { cn, Skeleton } from '@goodboy/ui';
import type { Session, SessionStage } from '@goodboy/types';
import {
  boardCardShell,
  type BoardCardDensity,
} from '../../../../shared/components/BoardCard/boardCardShell';
import { BOARD_CARD_TITLE_CLASS } from '../../../../shared/components/BoardCard/boardCardTitleClass';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';

type Props = {
  readonly session: Session;
  readonly density: BoardCardDensity;
  readonly lane: SessionStage;
};

export const CardPlaceholder = ({ session, density, lane }: Props) => {
  if (density === 'row') {
    return (
      <div aria-hidden data-card-placeholder="" className="flex min-h-8 items-center px-3">
        <Skeleton className="h-3 w-3/4" />
      </div>
    );
  }
  return (
    <div
      aria-hidden
      data-card-placeholder=""
      className={cn(
        'pointer-events-none flex shrink-0 flex-col gap-tight p-default',
        boardCardShell({ density }),
      )}
    >
      <span className="flex flex-col gap-1">
        <span className="relative flex">
          <span className={cn('invisible', BOARD_CARD_TITLE_CLASS)}>
            {sessionTitle({ session })}
          </span>
          <Skeleton className="absolute top-1 left-0 h-3 w-3/4" />
        </span>
        <span className="flex h-4 items-center">
          <Skeleton className="h-2 w-1/2" />
        </span>
      </span>
      {lane === 'building' ? null : (
        <span className="flex h-4 items-center">
          <Skeleton className="h-2 w-1/3" />
        </span>
      )}
    </div>
  );
};
