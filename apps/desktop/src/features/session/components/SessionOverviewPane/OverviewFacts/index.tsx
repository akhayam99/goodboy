import type { Session } from '@goodboy/types';
import { elapsedWordOf } from '../../../central/board/elapsedWordOf';
import { useSessionAgentTime } from '../../../hooks/useSessionAgentTime';
import { LinkedWork } from '../../LinkedWork';
import { SessionCostChip } from '../SessionCostChip';

type Props = {
  readonly session: Session;
};

export const OverviewFacts = ({ session }: Props) => {
  const sessionId = session.id;
  const elapsedMs = useSessionAgentTime({ sessionId });
  return (
    <div
      data-overview-facts=""
      className="flex h-5 min-w-0 items-center gap-1 text-meta text-muted-foreground"
    >
      <LinkedWork session={session} />
      <SessionCostChip sessionId={sessionId} />
      {elapsedMs > 0 ? (
        <span className="min-w-0 truncate tabular-nums">
          {`· ${elapsedWordOf({ elapsedMs })} of agent time`}
        </span>
      ) : null}
    </div>
  );
};
