import { StateDot } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { autoDotOf } from '../../../auto/autoDotOf';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { isRunAskingOf } from '../../../auto/isRunAskingOf';
import { leadClockStartOf } from '../../../auto/chat/leadClockStartOf';
import { useEndedRunIds } from '../../../../shared/hooks/useEndedRunIds';
import { HeadClock } from '../AgentDetailPane/HeadClock';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

export const LeadHeaderWord = ({ sessionId, rootAgentId }: Props) => {
  const view = useAppStore((state) =>
    state.autoTreeViews[sessionId]?.find((candidate) => candidate.tree.rootAgentId === rootAgentId),
  );
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgentId] ?? null);
  const isRunAsking = useAppStore(
    (state) =>
      view !== undefined &&
      isRunAskingOf({
        view,
        turnOf: ({ agentId }) => state.agentTurnState[agentId],
        questions: state.sessionOpenQuestions?.[sessionId] ?? EMPTY_ARRAY,
      }),
  );
  const endedAgentIds = useEndedRunIds({ sessionId });
  if (view === undefined) {
    return null;
  }
  const tree = autoTreeWordOf({
    view,
    rootTurn,
    isEnded: endedAgentIds.has(rootAgentId),
    isRunAsking,
  });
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
      {tree.isLive ? <HeadClock startedAt={leadClockStartOf({ view, rootTurn })} /> : null}
    </>
  );
};
