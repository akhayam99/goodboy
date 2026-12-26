import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Button, SkeletonRow } from '@goodboy/ui';
import type { Session, SessionAttentionReason } from '@goodboy/types';
import { PlainQuestion, useStagedQuestionIds } from '../../../context/questionCardSurfaces';
import { useAppStore } from '../../../../store';
import type { DecisionList } from '../../../decisions/decisionListContext';
import {
  DecisionScope,
  useDecisionDesk,
  useDecisionOffscreen,
} from '../../../decisions/decisionSurfaces';
import { useSessionEntryReads } from '../../hooks/useSessionEntryReads';
import { MoveCard } from '../MoveCard';
import { NeedsYouTile } from '../MoveCard/NeedsYouTile';
import { NeedsYouBrowserAsk } from '../SessionOverviewPane/NeedsYouBrowserAsk';
import { NeedsYouLead } from '../SessionOverviewPane/NeedsYouLead';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';
import { NeedsYouPermission } from '../SessionOverviewPane/NeedsYouPermission';
import { useOverviewModel } from '../SessionOverviewPane/useOverviewModel';
import { firstNeedOf } from './firstNeedOf';
import { heldNeedOf } from './heldNeedOf';
import { needsOfReason } from './needsOfReason';
import type { ShownNeed } from './shownNeed';
import { undoneNeedOf } from './undoneNeedOf';
import type { PressNeedKey } from './pressNeedKey';

type Props = {
  readonly session: Session;
  readonly reason: SessionAttentionReason;
  readonly headline: string;
  readonly isAway: boolean;
  readonly hasOther: boolean;
  readonly keysRef: RefObject<PressNeedKey | null>;
  readonly onOpen: () => void;
  readonly onLeave: () => void;
  readonly onShown: (params: ShownNeed) => () => void;
};

type NodeParams = {
  readonly item: NeedsYouItem;
};

const SCROLLER = '[data-scroll-viewport]';

const ACT = '[data-move-verb], [data-need-act]';

const stayOpen = (): void => undefined;

export const SessionNeed = ({
  session,
  reason,
  headline,
  isAway,
  hasOther,
  keysRef,
  onOpen,
  onLeave,
  onShown,
}: Props) => {
  const sessionId = session.id;
  const { entryRead } = useSessionEntryReads({ sessionId });
  const { needsYou, moves, actionsFor, kickerById, isReading } = useOverviewModel({ session });
  const staged = useStagedQuestionIds({});
  const heldAnswers = useAppStore((state) => state.heldAnswers);
  const undone = useAppStore((state) =>
    state.undoneAnswer?.sessionId === sessionId ? state.undoneAnswer : null,
  );
  const stagedIds = useMemo(
    () => [...staged, ...heldAnswers.map((entry) => entry.questionId)],
    [heldAnswers, staged],
  );
  const desk = useDecisionDesk({ scope: `home:${sessionId}` });
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [held, setHeld] = useState<NeedsYouItem | null>(null);
  const [actedId, setActedId] = useState<string | null>(null);
  const [backAtMs, setBackAtMs] = useState(0);
  useLayoutEffect(() => {
    scrollerRef.current = frameRef.current?.closest<HTMLElement>(SCROLLER) ?? null;
  });
  useDecisionOffscreen({ desk, scrollerRef });
  const isRead = entryRead !== 'reading' && !isReading;
  const items = useMemo(
    () => needsOfReason({ needsYou, moves, reason }),
    [moves, needsYou, reason],
  );
  const back = undoneNeedOf({ items, undone, shownAtMs: backAtMs });
  if (back !== null && undone !== null) {
    setBackAtMs(undone.atMs);
    setHeld(back);
  }
  const shownBefore = back ?? held;
  const isHeldNow =
    shownBefore?.kind === 'question' &&
    heldAnswers.some((entry) => entry.questionId === shownBefore.question.id);
  const need = heldNeedOf({
    held: back ?? held,
    first: firstNeedOf({ items, stagedIds, reason, isRead }),
    items,
    stagedIds,
    actedId: isHeldNow ? (shownBefore?.id ?? actedId) : actedId,
    isAway,
  });
  if (back === null && need.held !== held) {
    setHeld(need.held);
  }
  const { item, state } = need;
  const itemId = item?.id ?? null;
  const isSent = state === 'sent';
  const leaveRef = useRef(onLeave);
  leaveRef.current = onLeave;
  useEffect(() => {
    if (isSent) {
      leaveRef.current();
    }
  }, [isSent]);
  useEffect(() => {
    const active = document.activeElement;
    if (itemId !== null && (active === null || active === document.body)) {
      frameRef.current?.focus({ preventScroll: true });
    }
  }, [itemId]);
  useEffect(() => {
    keysRef.current = ({ key, hasModifier }) => desk.press({ key, hasModifier });
    return () => {
      keysRef.current = null;
    };
  }, [desk, keysRef]);
  const openQuestion = state === 'open' && item?.kind === 'question' ? item.question : null;
  const shownKind = state === 'open' ? (item?.kind ?? 'none') : 'none';
  useEffect(
    () =>
      onShown({
        kind: shownKind,
        question: openQuestion,
        inViewSinceMs: () => desk.inViewSinceMs(),
      }),
    [desk, onShown, openQuestion, shownKind],
  );
  const list = useMemo((): DecisionList => ({ openId: null, count: 1, choose: stayOpen }), []);

  const nodeOf = ({ item: shown }: NodeParams) => {
    switch (shown.kind) {
      case 'question':
        return (
          <PlainQuestion
            sessionId={sessionId}
            question={shown.question}
            isGone={state === 'gone'}
            onSent={() => setActedId(shown.id)}
            onLeave={() => frameRef.current?.focus({ preventScroll: true })}
          />
        );
      case 'permission':
        return (
          <NeedsYouPermission
            look="open"
            sessionId={sessionId}
            agentId={shown.permission.agentId}
            ask={shown.permission.ask}
            isPrimary
          />
        );
      case 'move':
        return (
          <MoveCard
            look="open"
            sessionId={sessionId}
            card={shown.card}
            isGone={state === 'gone'}
            actionsFor={actionsFor}
            density="needs"
            isPrimary
            project={kickerById.get(shown.id) ?? null}
          />
        );
      case 'lead':
        return <NeedsYouLead look="open" sessionId={sessionId} wait={shown.wait} isPrimary />;
      case 'browser':
        return <NeedsYouBrowserAsk look="open" lend={shown.lend} isPrimary />;
      default: {
        const exhaustive: never = shown;
        return exhaustive;
      }
    }
  };
  return (
    <DecisionScope desk={desk} list={list}>
      <div
        ref={frameRef}
        data-session-need={item?.kind ?? 'none'}
        role="group"
        aria-label={headline}
        tabIndex={-1}
        onClickCapture={(event) => {
          if (event.target instanceof Element && event.target.closest(ACT) !== null) {
            setActedId(itemId);
          }
        }}
        className="flex min-w-0 flex-col gap-default outline-none"
      >
        {item !== null ? (
          <div inert={state === 'gone'} className="min-w-0">
            {nodeOf({ item })}
          </div>
        ) : isSent ? (
          <p className="text-ui text-muted-foreground">
            {held?.kind === 'question'
              ? 'Your answer is on its way.'
              : 'Nothing more needs you here.'}
          </p>
        ) : isAway || isRead ? (
          <NeedsYouTile
            look="open"
            moveId={null}
            sentKey={null}
            isPrimary
            title={headline}
            meta=""
            below={null}
            actions={
              isAway ? null : (
                <Button size="sm" onClick={onOpen}>
                  Open the session
                </Button>
              )
            }
          />
        ) : (
          <SkeletonRow label="Reading what waits" />
        )}
        {state === 'gone' ? (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-default">
            <p role="status" className="min-w-0 text-ui text-muted-foreground">
              This no longer waits for you.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => (need.next === null ? onLeave() : setHeld(need.next))}
            >
              {need.next !== null || hasOther ? 'Next one' : 'Done'}
            </Button>
          </div>
        ) : null}
      </div>
    </DecisionScope>
  );
};
