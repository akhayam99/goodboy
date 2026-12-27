import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  PANE_RHYTHM,
  PageSentence,
  PaneShell,
  appScrollIntoView,
  cn,
  useEscapeLayer,
} from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { keyOwnerOf } from '../../../shared/keyboard/keyOwnerOf';
import { NAMES } from '../../../shared/utils/names';
import { PageGuideButton } from '../../help/PageGuideButton';
import { useKeysGivenBack } from '../../decisions/decisionSurfaces';
import type { PressNeedKey } from '../../session/sessionNeedSurfaces';
import { BoardFactsFrame } from '../../workspace/cardSurfaces';
import { Behind } from '../Behind';
import { BriefSentence } from '../BriefSentence';
import { HomeSkeleton } from '../HomeSkeleton';
import { HomeStart } from '../HomeStart';
import { homeNotes } from '../homeNotes';
import { useHomeModel } from '../hooks/useHomeModel';
import { useJoinMeeting } from '../hooks/useJoinMeeting';
import { useRequestPager } from '../hooks/useRequestPager';
import { homeFailuresOf } from '../model/homeFailuresOf';
import type { HomeDoor } from '../model/briefPart';
import { ReadFailures } from '../ReadFailures';
import { RequestCard } from '../Requests/RequestCard';
import { RequestPager } from '../Requests/RequestPager';
import { WaitingList } from '../Requests/WaitingList';
import { isWritingEvent } from './isWritingEvent';
import { stepKeyOf } from './stepKeyOf';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type BehindDoor = Exclude<HomeDoor, 'waiting'>;

type StepParams = {
  readonly by: -1 | 1;
};

type KeyParams = {
  readonly event: Pick<
    KeyboardEvent<HTMLElement> | globalThis.KeyboardEvent,
    | 'key'
    | 'target'
    | 'repeat'
    | 'metaKey'
    | 'ctrlKey'
    | 'altKey'
    | 'shiftKey'
    | 'defaultPrevented'
    | 'preventDefault'
  >;
};

const SHUT_ALONE: ReadonlyArray<HomeDoor> = ['waiting'];

export const HomeBriefing = ({ workspaceId }: Props) => {
  const model = useHomeModel({ workspaceId });
  const { waiting, isLoading, ahead } = model;
  const keptIds = useAppStore(
    useShallow((state) => state.heldAnswers.map((entry) => entry.sessionId)),
  );
  const pager = useRequestPager({ items: waiting, keptIds });
  const { open, go } = pager;
  const undone = useAppStore((state) => state.undoneAnswer);
  const shownUndoAt = useRef(undone?.atMs ?? 0);
  useEffect(() => {
    if (undone !== null && undone.atMs > shownUndoAt.current) {
      const isBack = waiting.some((item) => item.sessionId === undone.sessionId);
      if (isBack) {
        shownUndoAt.current = undone.atMs;
        go({ sessionId: undone.sessionId });
      }
    }
  }, [go, undone, waiting]);
  useEffect(() => () => void useAppStore.getState().settleHeldAnswers(), []);
  const session = useAppStore((state) =>
    open === null ? null : (sessionById(state.sessions, open.sessionId) ?? null),
  );
  const { join, isJoining } = useJoinMeeting({});
  const [isListOpen, setIsListOpen] = useState(false);
  const [behind, setBehind] = useState<BehindDoor | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<PressNeedKey | null>(null);
  const listId = useId();
  const behindId = useId();
  const hasList = waiting.length > 1;
  const isListShown = isListOpen && hasList;
  useEscapeLayer(() => setIsListOpen(false), isListShown);

  const openId = open?.sessionId ?? null;
  const shownRef = useRef(openId);
  useEffect(() => {
    const previous = shownRef.current;
    shownRef.current = openId;
    if (previous !== null && openId !== null && previous !== openId) {
      appScrollIntoView({ element: cardRef.current, behavior: 'auto', block: 'nearest' });
    }
  }, [openId]);

  const step = ({ by }: StepParams): void => {
    pager.step({ by });
  };
  const onKeyDown = ({ event }: KeyParams): void => {
    if (
      event.defaultPrevented ||
      isWritingEvent({ event }) ||
      keyOwnerOf({ state: useAppStore.getState() }) === 'overlay'
    ) {
      return;
    }
    const by = stepKeyOf({ event });
    const isOnButton =
      event.key === 'Enter' &&
      event.target instanceof Element &&
      event.target.closest('button, a') !== null;
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
    const isTaken =
      by !== null
        ? pager.step({ by })
        : !isOnButton &&
          !event.repeat &&
          keysRef.current?.({ key: event.key, hasModifier }) === true;
    if (isTaken) {
      event.preventDefault();
    }
  };
  useKeysGivenBack({ canHear: () => open !== null, onKeyDown });
  const isBehindShown =
    behind !== null && model.rest.some((part) => part.kind === 'door' && part.door === behind);
  const now = ahead.rows.find((row) => row.kind === 'meeting' && row.meeting.isNow);
  const isRequestShown = open !== null && session !== null;
  return (
    <PaneShell page="home">
      <div className={cn('@container flex min-w-0 flex-col pb-section', PANE_RHYTHM.headerInset)}>
        <BoardFactsFrame workspaceId={workspaceId}>
          {isLoading ? (
            <HomeSkeleton />
          ) : (
            <div
              data-home-briefing=""
              tabIndex={-1}
              onKeyDown={(event) => onKeyDown({ event })}
              className="flex min-w-0 flex-col gap-section outline-none"
            >
              <div className="flex min-w-0 flex-col gap-default">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-tight">
                  <PageSentence name={NAMES.home}>
                    <BriefSentence
                      parts={model.sentence}
                      openDoor={isListShown ? 'waiting' : null}
                      {...(!hasList && { shutDoors: SHUT_ALONE })}
                      listId={listId}
                      onDoor={() => setIsListOpen((wasOpen) => !wasOpen)}
                    />
                  </PageSentence>
                  <div className="flex shrink-0 items-center gap-tight">
                    {hasList && !pager.isAway ? (
                      <RequestPager
                        index={pager.index}
                        count={pager.items.length}
                        isListOpen={isListShown}
                        listId={listId}
                        onStep={step}
                        onList={() => setIsListOpen((wasOpen) => !wasOpen)}
                      />
                    ) : null}
                    <PageGuideButton />
                  </div>
                </div>
                {isListShown ? (
                  <WaitingList
                    id={listId}
                    items={pager.items}
                    openId={openId}
                    onPick={({ item }) => pager.go({ sessionId: item.sessionId })}
                  />
                ) : null}
                <div ref={cardRef} className="min-w-0 scroll-mt-default">
                  {isRequestShown ? (
                    <RequestCard
                      key={open.sessionId}
                      item={open}
                      session={session}
                      isAway={pager.isAway}
                      hasOther={pager.hasOther}
                      keysRef={keysRef}
                      onLeave={pager.leave}
                      onStep={pager.step}
                    />
                  ) : (
                    <HomeStart workspaceId={workspaceId} />
                  )}
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-default empty:hidden">
                {model.rest.length === 0 ? null : (
                  <p
                    ref={model.restRef}
                    data-home-rest=""
                    className="min-w-0 text-display text-muted-foreground"
                  >
                    <BriefSentence
                      parts={model.rest}
                      openDoor={isBehindShown ? behind : null}
                      listId={behindId}
                      onDoor={({ door }) => {
                        if (door !== 'waiting') {
                          setBehind((was) => (was === door ? null : door));
                        }
                      }}
                      isJoining={now?.kind === 'meeting' && isJoining({ meeting: now.meeting })}
                      onNotes={homeNotes.open}
                      onJoin={() => {
                        if (now?.kind === 'meeting') {
                          join({ meeting: now.meeting });
                        }
                      }}
                    />
                  </p>
                )}
                {isBehindShown ? (
                  <Behind key={behind} id={behindId} door={behind} model={model} />
                ) : null}
                <ReadFailures failures={homeFailuresOf({ model })} />
              </div>
            </div>
          )}
        </BoardFactsFrame>
      </div>
    </PaneShell>
  );
};
