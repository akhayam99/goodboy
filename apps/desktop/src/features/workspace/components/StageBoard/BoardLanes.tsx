import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { BOARD_LANE_FADE_PX, cn, PANE_RHYTHM, ScrollFade, SelectionMarquee } from '@goodboy/ui';
import type { Session, SessionId, SessionStage } from '@goodboy/types';
import { EMPTY_ARRAY } from '../../../../store';
import { useDragLasso } from '../../../../shared/hooks/useDragLasso';
import { MergeInOrder } from '../../../board/mergeTrain/MergeInOrder';
import type { BoardLayout } from './boardLayoutOf';
import { laneColumnsOf } from './laneColumnsOf';
import { BOARD_STAGES } from './boardStages';
import { StageColumn } from './StageColumn';
import type { BoardNavigation } from './useBoardNavigation';
import type { BoardSelection } from './useBoardSelection';
import { useBoardArrowKeys } from './useBoardArrowKeys';
import { useLaneTravel } from './useLaneTravel';

const LANE_STAGES = BOARD_STAGES.filter((stage) => stage !== 'attention' && stage !== 'done');

type Props = {
  readonly layout: BoardLayout;
  readonly byStage: ReadonlyMap<string, ReadonlyArray<Session>>;
  readonly unplaced: ReadonlyMap<string, SessionStage>;
  readonly archived: ReadonlyArray<Session>;
  readonly needsYou: ReactNode;
  readonly needsYouCount: number;
  readonly isArchivedLoading: boolean;
  readonly nav: BoardNavigation;
  readonly selection: BoardSelection;
  readonly onRestore: (session: Session) => Promise<void>;
  readonly motionResetKey: string | null;
  readonly onCardEnter: (target: CardHover) => void;
  readonly onCardLeave: () => void;
};

type CardHover = {
  readonly sessionId: SessionId;
  readonly anchor: HTMLElement;
};

export const BoardLanes = ({
  layout,
  byStage,
  unplaced,
  archived,
  needsYou,
  needsYouCount,
  isArchivedLoading,
  nav,
  selection,
  onRestore,
  motionResetKey,
  onCardEnter,
  onCardLeave,
}: Props) => {
  const columnsRef = useRef<HTMLDivElement | null>(null);
  const { selectIds, selectedIds } = selection;
  const onLassoSelect = useCallback(
    (ids: ReadonlyArray<SessionId>, mode: 'replace' | 'add') => selectIds(ids, mode),
    [selectIds],
  );
  const onArrowKeyDown = useBoardArrowKeys({ selection });
  const lasso = useDragLasso<SessionId>({ containerRef: columnsRef, onSelect: onLassoSelect });
  const columns = laneColumnsOf({ layout });
  const travelerIds = useLaneTravel({
    byStage,
    resetKey: motionResetKey,
    containerRef: columnsRef,
  });

  const placedReviews = useMemo(
    () => (byStage.get('review') ?? EMPTY_ARRAY).filter((session) => !unplaced.has(session.id)),
    [byStage, unplaced],
  );

  const done = (
    <StageColumn
      spec={{ kind: 'stage', stage: 'done' }}
      sessions={byStage.get('done') ?? EMPTY_ARRAY}
      unplaced={unplaced}
      nav={nav}
      selection={selection}
      onClearSelection={selection.clearAll}
      onRestore={onRestore}
      motionResetKey={motionResetKey}
      travelerIds={travelerIds}
      onCardEnter={onCardEnter}
      onCardLeave={onCardLeave}
    />
  );
  const archive = (
    <StageColumn
      spec={{ kind: 'archived' }}
      sessions={archived}
      nav={nav}
      selection={selection}
      onClearSelection={selection.clearAll}
      onRestore={onRestore}
      isLoading={isArchivedLoading}
      motionResetKey={motionResetKey}
      onCardEnter={onCardEnter}
      onCardLeave={onCardLeave}
    />
  );

  return (
    <ScrollFade
      orientation="horizontal"
      fadeSize={BOARD_LANE_FADE_PX}
      className="relative min-h-0 w-[calc(100%+12px)] flex-1"
    >
      <div
        ref={columnsRef}
        onPointerDown={lasso.onPointerDown}
        onKeyDown={onArrowKeyDown}
        data-selecting={selectedIds.length > 0}
        style={columns.style}
        className={cn(
          'group/select-list relative grid h-full min-h-0 grid-rows-[minmax(0,1fr)] pr-3',
          PANE_RHYTHM.board.laneGap,
          columns.className,
        )}
      >
        {LANE_STAGES.map((stage) => (
          <StageColumn
            key={stage}
            spec={{ kind: 'stage', stage }}
            sessions={byStage.get(stage) ?? EMPTY_ARRAY}
            unplaced={unplaced}
            {...(stage === 'review' && {
              action: <MergeInOrder sessions={placedReviews} />,
            })}
            {...(stage === 'running' && { lead: needsYou, leadCount: needsYouCount })}
            nav={nav}
            selection={selection}
            onClearSelection={selection.clearAll}
            onRestore={onRestore}
            motionResetKey={motionResetKey}
            travelerIds={travelerIds}
            onCardEnter={onCardEnter}
            onCardLeave={onCardLeave}
          />
        ))}
        <div className="flex min-h-0 min-w-0 flex-col">
          {done}
          {archive}
        </div>
        <SelectionMarquee rect={lasso.rect} />
      </div>
    </ScrollFade>
  );
};
