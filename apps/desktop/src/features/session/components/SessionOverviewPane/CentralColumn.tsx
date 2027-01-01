import { useEffect, useMemo, useRef, useState } from 'react';
import { appScrollIntoView, HeightMotion, PANE_RHYTHM, SPACE_PX } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAtFirstPaint } from '../../../../shared/hooks/useAtFirstPaint';
import { useHeldSlots } from '../../../../shared/hooks/useHeldSlots';
import { useHeldValue } from '../../../../shared/hooks/useHeldValue';
import { usePointerHold } from '../../../../shared/hooks/usePointerHold';
import { useAppStore } from '../../../../store';
import { isFolderOnlySession } from '../../../../store/slices/project-mounts/folderPlaces/isFolderOnlySession';
import { isRebaseOffered } from '../../central/next/isRebaseOffered';
import { useGoalOffer } from '../../hooks/useGoalOffer';
import { useMoveKeys } from '../../hooks/useMoveKeys';
import { useVoiceMoves } from '../../hooks/useVoiceMoves';
import { BranchList } from '../BranchList';
import { arrivalOf } from './arrivalOf';
import { ArrivalPill } from './ArrivalPill';
import { EmptySessionStart } from './EmptySessionStart';
import { FolderCard } from './FolderCard';
import { NeedsYouSection } from './NeedsYouSection';
import { NextSection } from './NextSection';
import { NowSection } from './NowSection';
import { OverviewLog } from './OverviewLog';
import { sectionHoldOf } from './sectionHoldOf';
import { UnassignedNotes } from './UnassignedNotes';
import { useOverviewModel } from './useOverviewModel';
import type { OverviewNoticesView } from './useOverviewNotices';

type Props = {
  readonly session: Session;
};

const failureCountOf = ({ notices }: Pick<OverviewNoticesView, 'notices'>): number =>
  notices.filter((notice) => notice.kind === 'failure').length;

export const CentralColumn = ({ session }: Props) => {
  const sessionId = session.id;
  const {
    isArchived,
    isReading,
    failedMountIds,
    retryingMountIds,
    retryMountRead,
    isEmpty,
    actionsFor,
    moves,
    needsYou: needsYouItems,
    kickerById,
    noteById,
    board,
    now: nowItems,
    noticesView: liveNoticesView,
  } = useOverviewModel({ session });
  const isFolderOnly = useAppStore((state) => isFolderOnlySession({ state, sessionId }));
  const goalOffer = useGoalOffer({ sessionId });
  const hold = usePointerHold();
  const needsYouMode = sectionHoldOf({ hold, section: 'needs-you' });
  const nowMode = sectionHoldOf({ hold, section: 'now' });
  const nextMode = sectionHoldOf({ hold, section: 'next' });
  const needsYou = useHeldSlots({
    items: needsYouItems,
    keyOf: ({ item }) => item.id,
    mode: needsYouMode,
  });
  const now = useHeldSlots({ items: nowItems, keyOf: ({ item }) => item.id, mode: nowMode });
  const steps = useMemo(() => [...moves.next, ...moves.rest], [moves.next, moves.rest]);
  const next = useHeldSlots({ items: steps, keyOf: ({ item }) => item.id, mode: nextMode });
  const noticesView = useHeldValue({ value: liveNoticesView, isHeld: nextMode !== 'free' });
  const columnRef = useRef<HTMLDivElement>(null);
  const hasNeedsYou = needsYouItems.length > 0;
  const hasNeedsYouAtEntry = useAtFirstPaint({ key: sessionId, value: hasNeedsYou });
  const hasLiveAsk = needsYouItems.some((item) => item.kind !== 'move');
  const hasFilledMove = hasNeedsYouAtEntry ? !hasNeedsYou : !hasLiveAsk;
  const arrival = hold.isPressed
    ? null
    : arrivalOf({
        needsYou: needsYou.hasDeferred ? needsYouItems : [],
        shownIds: needsYou.slots.map(({ item }) => item.id),
        hasNewFailure: failureCountOf(liveNoticesView) > failureCountOf(noticesView),
        hasNewWork: now.hasDeferred,
        hasNewStep: next.hasDeferred || liveNoticesView.notices.length > noticesView.notices.length,
      });
  const [isShowing, setIsShowing] = useState(false);
  useMoveKeys({ sessionId, containerRef: columnRef, moves, actionsFor });
  useVoiceMoves({ sessionId, moves, actionsFor });
  useEffect(() => {
    if (!isShowing || hold.isHeld) {
      return;
    }
    setIsShowing(false);
    appScrollIntoView({
      element: columnRef.current?.querySelector('[data-overview-section]') ?? null,
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [hold.isHeld, isShowing]);
  const hasLead = needsYou.slots.length > 0 || now.slots.length > 0;
  return (
    <div ref={columnRef} data-central-column className="relative min-w-0">
      {arrival === null ? null : (
        <ArrivalPill
          kind={arrival}
          hold={hold}
          onShow={() => {
            setIsShowing(true);
            hold.release();
          }}
        />
      )}
      <div className={PANE_RHYTHM.stack}>
        {isEmpty ? <EmptySessionStart session={session} /> : null}
        <HeightMotion isOpen={hasLead} parentGapPx={SPACE_PX.section}>
          <div data-overview-lead="" className={PANE_RHYTHM.stack}>
            <NeedsYouSection
              sessionId={sessionId}
              slots={needsYou.slots}
              mode={needsYouMode}
              actionsFor={actionsFor}
              kickerById={kickerById}
              noteById={noteById}
              isMovePrimary={hasNeedsYouAtEntry}
              hold={hold}
            />
            <NowSection sessionId={sessionId} slots={now.slots} hold={hold} />
          </div>
        </HeightMotion>
        <NextSection
          session={session}
          slots={next.slots}
          mode={nextMode}
          noticesView={isArchived ? null : noticesView}
          goalOffer={isArchived ? null : goalOffer}
          actionsFor={actionsFor}
          hasFilledMove={hasFilledMove}
          isReading={isReading}
          hold={hold}
        />
        {isEmpty || isFolderOnly ? null : (
          <BranchList
            key={sessionId}
            session={session}
            view={board}
            mountRows={liveNoticesView.rows}
            statusOf={liveNoticesView.statusOf}
            isRebaseInNext={isRebaseOffered({ cards: steps })}
            failedMountIds={failedMountIds}
            retryingMountIds={retryingMountIds}
            onRetryRead={retryMountRead}
            hold={hold}
          />
        )}
        {isArchived || isEmpty ? null : <FolderCard sessionId={sessionId} hold={hold} />}
        {isArchived ? null : <UnassignedNotes sessionId={sessionId} hold={hold} />}
        <HeightMotion isOpen={!isEmpty} parentGapPx={SPACE_PX.section}>
          {isEmpty ? null : (
            <OverviewLog
              session={session}
              isWorkTold={nowItems.length > 0}
              isAskTold={needsYouItems.length > 0}
              hold={hold}
            />
          )}
        </HeightMotion>
      </div>
    </div>
  );
};
