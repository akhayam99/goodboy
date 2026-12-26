import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Button, SkeletonRow } from '@goodboy/ui';
import type { Session, SessionAttentionReason } from '@goodboy/types';
import { useAskerNoun } from '../../../../store/hooks/useAskerNoun';
import { useStagedQuestionIds } from '../../../context/questionCardSurfaces';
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
import { NeedsYouPermission } from '../SessionOverviewPane/NeedsYouPermission';
import { NeedsYouQuestion } from '../SessionOverviewPane/NeedsYouQuestion';
import { useOverviewModel } from '../SessionOverviewPane/useOverviewModel';
import { firstNeedOf } from './firstNeedOf';

type HeadParams = {
  readonly asker: string | null;
};

type Props = {
  readonly session: Session;
  readonly reason: SessionAttentionReason;
  readonly headline: string;
  readonly head: (params: HeadParams) => ReactNode;
  readonly openLabel: string;
  readonly onOpen: () => void;
};

const SCROLLER = '[data-scroll-viewport]';

const stayOpen = (): void => undefined;

export const SessionNeed = ({ session, reason, headline, head, openLabel, onOpen }: Props) => {
  const sessionId = session.id;
  const { entryRead } = useSessionEntryReads({ sessionId });
  const { needsYou, actionsFor, kickerById, isReading } = useOverviewModel({ session });
  const stagedIds = useStagedQuestionIds({});
  const desk = useDecisionDesk({ scope: `home:${sessionId}` });
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    scrollerRef.current = frameRef.current?.closest<HTMLElement>(SCROLLER) ?? null;
  });
  useDecisionOffscreen({ desk, scrollerRef });
  const item = firstNeedOf({ items: needsYou, stagedIds, reason });
  const askerId = item?.kind === 'question' ? (item.question.createdByAgentId ?? null) : null;
  const noun = useAskerNoun({ sessionId, agentId: askerId });
  const list = useMemo(
    (): DecisionList => ({ openId: null, count: 1, isAskerHidden: true, choose: stayOpen }),
    [],
  );
  const itemId = item?.id ?? null;
  useEffect(() => {
    const active = document.activeElement;
    if (itemId !== null && (active === null || active === document.body)) {
      frameRef.current?.focus({ preventScroll: true });
    }
  }, [itemId]);
  const nodeOf = () => {
    if (item === null) {
      return reason !== 'pr-approved' && (entryRead === 'reading' || isReading) ? (
        <SkeletonRow label="Reading what waits" />
      ) : (
        <NeedsYouTile
          look="open"
          moveId={null}
          sentKey={null}
          isPrimary
          title={headline}
          meta=""
          below={null}
          actions={
            <Button size="sm" onClick={onOpen}>
              {openLabel}
            </Button>
          }
        />
      );
    }
    switch (item.kind) {
      case 'question':
        return (
          <NeedsYouQuestion
            sessionId={sessionId}
            question={item.question}
            note=""
            isOpen
            isStaged={false}
            isGone={false}
            isActed={false}
            onOpen={stayOpen}
          />
        );
      case 'permission':
        return (
          <NeedsYouPermission
            look="open"
            sessionId={sessionId}
            agentId={item.permission.agentId}
            ask={item.permission.ask}
            isPrimary
          />
        );
      case 'move':
        return (
          <MoveCard
            look="open"
            sessionId={sessionId}
            card={item.card}
            isGone={false}
            actionsFor={actionsFor}
            density="needs"
            isPrimary
            project={kickerById.get(item.id) ?? null}
          />
        );
      case 'lead':
        return <NeedsYouLead look="open" sessionId={sessionId} wait={item.wait} isPrimary />;
      case 'browser':
        return <NeedsYouBrowserAsk look="open" lend={item.lend} isPrimary />;
      default: {
        const exhaustive: never = item;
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
        aria-label={`Open: ${headline}`}
        tabIndex={-1}
        onKeyDown={(event) => {
          const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
          const isOwn = event.target === event.currentTarget && !event.repeat;
          if (isOwn && desk.press({ key: event.key, hasModifier, isOnCard: true })) {
            event.preventDefault();
          }
        }}
        className="flex min-w-0 flex-col gap-tight outline-none"
      >
        {head({ asker: noun === null ? null : `${noun} asks` })}
        {nodeOf()}
      </div>
    </DecisionScope>
  );
};
