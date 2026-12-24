import { useRef } from 'react';
import { HeightMotion, PANE_RHYTHM, SPACE_PX } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { AskFoot } from '../../ask/components/AskFoot';
import { useAtFirstPaint } from '../../../../shared/hooks/useAtFirstPaint';
import { useHeldSlots } from '../../../../shared/hooks/useHeldSlots';
import { useHeldValue } from '../../../../shared/hooks/useHeldValue';
import { usePointerHold } from '../../../../shared/hooks/usePointerHold';
import { useMoveKeys } from '../../hooks/useMoveKeys';
import { useVoiceMoves } from '../../hooks/useVoiceMoves';
import { ProjectBlocks } from '../ProjectBlocks';
import { EmptySessionStart } from './EmptySessionStart';
import { FolderCard } from './FolderCard';
import { NeedsYouSection } from './NeedsYouSection';
import { NextOverflow } from './NextOverflow';
import { NextSection } from './NextSection';
import { NowSection } from './NowSection';
import { OverviewLog } from './OverviewLog';
import { OverviewNotices } from './OverviewNotices';
import { OverviewFacts } from './OverviewFacts';
import { UnassignedNotes } from './UnassignedNotes';
import { useOverviewModel } from './useOverviewModel';

type Props = {
  readonly session: Session;
};

export const CentralColumn = ({ session }: Props) => {
  const sessionId = session.id;
  const {
    isArchived,
    isReading,
    failedMountIds,
    retryMountRead,
    isEmpty,
    actionsFor,
    moves,
    looseQuestions,
    permission,
    browserAsk,
    shownAskIds,
    hasNeedsYou,
    kickerById,
    board,
    placed,
    now,
    isNowShown,
    noticesView: liveNoticesView,
  } = useOverviewModel({ session });
  const hold = usePointerHold();
  const noticesView = useHeldValue({ value: liveNoticesView, isHeld: hold.isHeld });
  const needsYou = useHeldSlots({
    items: moves.needsYou,
    keyOf: ({ item }) => item.id,
    isHeld: hold.isHeld,
  });
  const hasHeldNeedsYou =
    needsYou.slots.length > 0 ||
    looseQuestions.length > 0 ||
    permission !== null ||
    browserAsk !== null;
  const columnRef = useRef<HTMLDivElement>(null);
  const hasNeedsYouAtEntry = useAtFirstPaint({ key: sessionId, value: hasNeedsYou });
  const hasLiveAsk = looseQuestions.length > 0 || permission !== null || browserAsk !== null;
  const hasFilledMove = hasNeedsYouAtEntry ? !hasNeedsYou : !hasLiveAsk;
  useMoveKeys({ sessionId, containerRef: columnRef, moves, actionsFor });
  useVoiceMoves({ sessionId, moves, actionsFor });
  return (
    <div ref={columnRef} data-central-column className={PANE_RHYTHM.stack}>
      {isEmpty ? null : <OverviewFacts sessionId={sessionId} elapsedMs={board.kpis.elapsedMs} />}
      {isArchived ? null : (
        <HeightMotion
          isOpen={noticesView.rows.length > 0 || noticesView.isPublishShown}
          parentGapPx={SPACE_PX.section}
        >
          <OverviewNotices session={session} view={noticesView} />
        </HeightMotion>
      )}
      {isArchived ? null : <UnassignedNotes sessionId={sessionId} />}
      {isEmpty ? <EmptySessionStart session={session} /> : null}
      <HeightMotion isOpen={hasHeldNeedsYou || isNowShown} parentGapPx={SPACE_PX.section}>
        <div data-overview-lead="" className={PANE_RHYTHM.stack}>
          <NeedsYouSection
            sessionId={sessionId}
            slots={needsYou.slots}
            questions={looseQuestions}
            permission={permission}
            browserAsk={browserAsk}
            actionsFor={actionsFor}
            kickerById={kickerById}
            isMovePrimary={hasNeedsYouAtEntry}
            hold={hold}
          />
          <NowSection sessionId={sessionId} model={now} />
        </div>
      </HeightMotion>
      <NextSection
        sessionId={sessionId}
        cards={moves.next}
        actionsFor={actionsFor}
        hasFilledMove={hasFilledMove}
        isReading={isReading}
        failedMountIds={failedMountIds}
        onRetryRead={retryMountRead}
        hold={hold}
      />
      <NextOverflow sessionId={sessionId} cards={placed.loose} actionsFor={actionsFor} />
      {isEmpty || board.board.rows.length === 0 ? null : (
        <ProjectBlocks
          key={sessionId}
          session={session}
          view={board}
          cards={moves.rest}
          cardsByRowId={placed.byRowId}
          actionsFor={actionsFor}
          shownAskIds={shownAskIds}
          permissionMount={permission === null ? null : { mountId: permission.mountId }}
        />
      )}
      {isArchived || isEmpty ? null : <FolderCard sessionId={sessionId} />}
      <HeightMotion isOpen={!isEmpty} parentGapPx={SPACE_PX.section}>
        {isEmpty ? null : <OverviewLog session={session} />}
      </HeightMotion>
      {isArchived || isEmpty ? null : <AskFoot session={session} />}
    </div>
  );
};
