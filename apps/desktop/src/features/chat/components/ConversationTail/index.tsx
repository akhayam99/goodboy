import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { AgentId, Session } from '@goodboy/types';
import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { useStoppedAnswer } from '../../../../store/hooks/useStoppedAnswer';
import { ConversationLiveRow } from './ConversationLiveRow';
import { ConversationTailLine } from './ConversationTailLine';
import type { DockFailure } from './dockFailureOf';
import { DockFailureLine } from './DockFailureLine';
import { DockStoppedLine } from './DockStoppedLine';
import { useAutoChildRecovery } from './useAutoChildRecovery';

type Props = {
  readonly slot: HTMLElement | null;
  readonly session: Session;
  readonly agentId: AgentId | null;
  readonly lead: ReactNode;
  readonly hasAsks: boolean;
  readonly live: ConversationLive | null;
  readonly stop: ConversationStop | null;
  readonly failure: DockFailure | null;
  readonly queued: ReactNode;
};

export const ConversationTail = ({
  slot,
  session,
  agentId,
  lead,
  hasAsks,
  live,
  stop,
  failure: givenFailure,
  queued,
}: Props) => {
  const failure = useAutoChildRecovery({ sessionId: session.id, agentId, failure: givenFailure });
  const stopped = useStoppedAnswer({ agentId });
  if (slot === null) {
    return null;
  }
  return createPortal(
    <>
      {lead}
      {failure === null ? null : <DockFailureLine failure={failure} agentId={agentId} />}
      {stopped === null || agentId === null || failure !== null ? null : (
        <DockStoppedLine sessionId={session.id} agentId={agentId} stopped={stopped} />
      )}
      {hasAsks && agentId !== null && failure === null ? (
        <ConversationTailLine sessionId={session.id} agentId={agentId} />
      ) : null}
      {live === null || stop === null ? null : <ConversationLiveRow live={live} stop={stop} />}
      {queued}
    </>,
    slot,
  );
};
