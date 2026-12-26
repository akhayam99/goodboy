import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Session, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';
import { formatSpan } from '../../../../../shared/utils/time/formatSpan';
import { useNow } from '../../../../../shared/hooks/useNow';
import type { NeedsYouCard as Card } from '../../../../board/needsYou/needsYouOf';
import { openAttentionTarget } from '../../../../session/openAttentionTarget';
import { NeedsYouCard } from '../NeedsYouCard';
import { ATTENTION_REASON_META } from '../../../../session/session-stage';
import { projectLineOf } from '../projectLineOf';
import type { CardHover } from '../StageBoardCard/useCardHover';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessions: ReadonlyArray<Session>;
  readonly cards: ReadonlyArray<Card>;
  readonly onCardEnter?: (target: CardHover) => void;
  readonly onCardLeave?: () => void;
};

type WordsParams = {
  readonly card: Card;
  readonly now: number;
};

type OpenParams = {
  readonly card: Card;
};

const AGE_MS = 30_000;

const waitWordsOf = ({ card, now }: WordsParams): string => {
  const age = formatSpan({ from: card.move.since, to: now });
  const wait = [
    age === '' ? '' : `Waiting ${age}`,
    card.questionCount > 1 ? `${card.questionCount} questions` : '',
  ]
    .filter((part) => part !== '')
    .join(', ');
  return wait === '' ? card.move.title : `${wait}. ${card.move.title}`;
};

export const NeedsYouCards = ({
  workspaceId,
  sessions,
  cards,
  onCardEnter,
  onCardLeave,
}: Props) => {
  const now = useNow(AGE_MS);
  const titles = useMemo(
    () => new Map(sessions.map((session) => [session.id, sessionTitle({ session })])),
    [sessions],
  );
  const projects = useAppStore(
    useShallow((state) =>
      cards.map((card) =>
        projectLineOf({ mounts: state.sessionProjectMounts[card.sessionId] ?? EMPTY_ARRAY }),
      ),
    ),
  );

  const open = ({ card }: OpenParams): void => {
    void openAttentionTarget({
      target: {
        workspaceId,
        sessionId: card.sessionId,
        reason: null,
        agentId: null,
      },
    }).catch((error: unknown) =>
      useAppStore
        .getState()
        .reportError({ recovery: CHECK_STATE, title: "Couldn't open this session", error }),
    );
  };

  return cards.map((card, index) => (
    <NeedsYouCard
      key={card.sessionId}
      sessionId={card.sessionId}
      title={titles.get(card.sessionId) ?? ''}
      projects={projects[index] ?? ''}
      reason={card.move.title}
      words={waitWordsOf({ card, now })}
      tone={ATTENTION_REASON_META[card.move.reason].tone}
      isAboutChecks={card.move.reason === 'ci-failed'}
      onOpen={() => open({ card })}
      onHoverEnter={onCardEnter}
      onHoverLeave={onCardLeave}
    />
  ));
};
