import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type {
  Agent,
  AgentId,
  OpenQuestion,
  SessionId,
  TelemetryRecord,
  TurnState,
} from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { useAgentRoutings } from '../../../../../shared/hooks/useAgentRoutings';
import { useSessionRunHistory } from '../../../../../shared/hooks/useSessionRunHistory';
import { agentSpendById } from '../../../../../shared/utils/agentSpendById';
import { agentEventsOf } from '../../../graph/agentEventsOf';
import type { RunGraphModel } from '../../../graph/runGraphTypes';
import { runGraphOf } from '../../../graph/runGraphOf';
import { descendantAgentsOf } from '../../../../session/descendantAgentsOf';
import { useEndedRunIds } from '../../../../../shared/hooks/useEndedRunIds';

type Params = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly view: AutoTreeView | null;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_TELEMETRY: ReadonlyArray<TelemetryRecord> = [];

type GroupParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const openQuestionsByAgentOf = ({
  questions,
}: GroupParams): Readonly<Record<AgentId, ReadonlyArray<OpenQuestion> | undefined>> => {
  const grouped: Record<AgentId, Array<OpenQuestion>> = {};
  for (const question of questions) {
    if (question.status !== 'open' || question.createdByAgentId === undefined) {
      continue;
    }
    const list = grouped[question.createdByAgentId] ?? [];
    list.push(question);
    grouped[question.createdByAgentId] = list;
  }
  return grouped;
};

export const useRunGraph = ({ sessionId, rootAgentId, view }: Params): RunGraphModel | null => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const questions = useSessionOpenQuestions(sessionId);
  const agentRunHistory = useSessionRunHistory({ sessionId });
  const descendants = useMemo(
    () => descendantAgentsOf({ agents, rootId: rootAgentId }),
    [agents, rootAgentId],
  );
  const descendantIds = useMemo(() => descendants.map((agent) => agent.id), [descendants]);
  const routingByAgentId = useAgentRoutings({ sessionId, agentIds: descendantIds });
  const turnByAgentId = useAppStore(
    useShallow((state) => {
      const turns: Record<AgentId, TurnState> = {};
      for (const agent of descendants) {
        const turn = state.agentTurnState[agent.id];
        if (turn !== undefined) {
          turns[agent.id] = turn;
        }
      }
      return turns;
    }),
  );
  const endedAgentIds = useEndedRunIds({ sessionId });
  const openQuestionsByAgentId = useMemo(() => openQuestionsByAgentOf({ questions }), [questions]);
  const spendByAgentId = useMemo(
    () => agentSpendById({ records: telemetry, agents, agentRunHistory }),
    [agentRunHistory, agents, telemetry],
  );
  return useMemo((): RunGraphModel | null => {
    if (view === null) {
      return null;
    }
    const graph = runGraphOf({
      view,
      agents: descendants,
      turnByAgentId,
      openQuestionsByAgentId,
      spendByAgentId,
      routingByAgentId,
      endedAgentIds,
    });
    return { graph, events: agentEventsOf({ view, graph }) };
  }, [
    descendants,
    endedAgentIds,
    openQuestionsByAgentId,
    routingByAgentId,
    spendByAgentId,
    turnByAgentId,
    view,
  ]);
};
