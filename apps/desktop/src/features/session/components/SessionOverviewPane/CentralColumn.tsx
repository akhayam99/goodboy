import { useRef } from 'react';
import { HeightMotion, PANE_RHYTHM, SPACE_PX } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { AskFoot } from '../../ask/components/AskFoot';
import { useAtFirstPaint } from '../../../../shared/hooks/useAtFirstPaint';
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
    shownAskIds,
    hasNeedsYou,
    kickerById,
    board,
    placed,
    now,
    isNowShown,
    noticesView,
  } = useOverviewModel({ session });
  const columnRef = useRef<HTMLDivElement>(null);
  const hasNeedsYouAtEntry = useAtFirstPaint({ key: sessionId, value: hasNeedsYou });
  const hasLiveAsk = looseQuestions.length > 0 || permission !== null;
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
      <HeightMotion isOpen={hasNeedsYou || isNowShown} parentGapPx={SPACE_PX.section}>
        <div data-overview-lead="" className={PANE_RHYTHM.stack}>
          <NeedsYouSection
            sessionId={sessionId}
            cards={moves.needsYou}
            questions={looseQuestions}
            permission={permission}
            actionsFor={actionsFor}
            kickerById={kickerById}
            isMovePrimary={hasNeedsYouAtEntry}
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
