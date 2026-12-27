import { StateDot } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { autoDotOf } from '../../../auto/autoDotOf';
import { leadClockStartOf } from '../../../auto/chat/leadClockStartOf';
import { useLeadWord } from '../../hooks/useLeadWord';
import { HeadClock } from '../AgentDetailPane/HeadClock';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly hasClock?: boolean;
};

export const LeadHeaderWord = ({ sessionId, rootAgentId, hasClock = true }: Props) => {
  const view = useAppStore((state) =>
    state.autoTreeViews[sessionId]?.find((candidate) => candidate.tree.rootAgentId === rootAgentId),
  );
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgentId] ?? null);
  const tree = useLeadWord({ sessionId, rootAgentId, view });
  if (view === undefined || tree === null) {
    return null;
  }
  return (
    <>
      <span
        data-head-state=""
        data-lead-state={tree.lead.stop}
        className="flex shrink-0 items-center gap-tight"
      >
        <StateDot state={autoDotOf({ state: tree.state })} label={tree.word} isLive={tree.isLive} />
        <span className="text-meta text-muted-foreground">{tree.word}</span>
      </span>
      {tree.isLive && hasClock ? (
        <HeadClock startedAt={leadClockStartOf({ view, rootTurn })} />
      ) : null}
    </>
  );
};
