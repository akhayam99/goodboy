import type { SessionId } from '@goodboy/types';
import { elapsedWordOf } from '../../../central/board/boardRowWordsOf';
import { useSessionAgentTime } from '../../../hooks/useSessionAgentTime';
import { OverviewTicket } from '../OverviewTicket';
import { SessionCostChip } from '../SessionCostChip';

type Props = {
  readonly sessionId: SessionId;
};

export const OverviewFacts = ({ sessionId }: Props) => {
  const elapsedMs = useSessionAgentTime({ sessionId });
  return (
    <div
      data-overview-facts=""
      className="flex h-5 min-w-0 items-center gap-1 text-meta text-muted-foreground"
    >
      <OverviewTicket sessionId={sessionId} />
      <SessionCostChip sessionId={sessionId} />
      {elapsedMs > 0 ? (
        <span className="min-w-0 truncate tabular-nums">
          {`· ${elapsedWordOf({ elapsedMs })} of agent time`}
        </span>
      ) : null}
    </div>
  );
};
