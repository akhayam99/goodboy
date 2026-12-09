import type { AgentId, IsoDateTime, SessionId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import type { TurnOutcome } from '../../utils/turnOutcome';
import { TurnChangesCard } from '../TurnChangesCard';
import { TurnFooter } from '../TurnFooter';

type Props = {
  readonly item: Extract<TranscriptItem, { kind: 'usage' }>;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
  readonly outcome?: TurnOutcome;
  readonly startedAt?: IsoDateTime | null;
  readonly isFooterHidden?: boolean;
};

export const TranscriptUsage = ({
  item,
  sessionId,
  agentId,
  outcome,
  startedAt,
  isFooterHidden = false,
}: Props) => (
  <>
    {sessionId === null ? null : <TurnChangesCard sessionId={sessionId} runId={item.runId} />}
    {isFooterHidden ? null : (
      <TurnFooter
        item={item}
        sessionId={sessionId}
        agentId={agentId}
        outcome={outcome}
        startedAt={startedAt}
      />
    )}
  </>
);
