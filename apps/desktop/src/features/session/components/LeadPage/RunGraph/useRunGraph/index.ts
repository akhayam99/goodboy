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
import { useAppStore, useSessionOpenQuestions } from '../../../../../../store';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';
import { useSessionRunHistory } from '../../../../../../shared/hooks/useSessionRunHistory';
import { agentSpendById } from '../../../../../../shared/utils/agentSpendById';
import type { AgentEvent } from '../../../../../auto/graph/agentEventTypes';
import { agentEventsOf } from '../../../../../auto/graph/agentEventsOf';
import type { RunGraph } from '../../../../../auto/graph/runGraphTypes';
import { runGraphOf } from '../../../../../auto/graph/runGraphOf';
import { descendantAgentsOf } from '../../../../descendantAgentsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly view: AutoTreeView;
};

export type RunGraphModel = Readonly<{
  graph: RunGraph;
  events: ReadonlyArray<AgentEvent>;
}>;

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

export const useRunGraph = ({ sessionId, rootAgentId, view }: Params): RunGraphModel => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const questions = useSessionOpenQuestions(sessionId);
  const agentRunHistory = useSessionRunHistory({ sessionId });
  const descendants = useMemo(
    () => descendantAgentsOf({ agents, rootId: rootAgentId }),
    [agents, rootAgentId],
  );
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
  const openQuestionsByAgentId = useMemo(() => openQuestionsByAgentOf({ questions }), [questions]);
  const spendByAgentId = useMemo(
    () => agentSpendById({ records: telemetry, agents, agentRunHistory }),
    [agentRunHistory, agents, telemetry],
  );
  const graph = useMemo(
    () =>
      runGraphOf({
        view,
        agents: descendants,
        turnByAgentId,
        openQuestionsByAgentId,
        spendByAgentId,
      }),
    [descendants, openQuestionsByAgentId, spendByAgentId, turnByAgentId, view],
  );
  const events = useMemo(() => agentEventsOf({ view, graph }), [graph, view]);
  return { graph, events };
};
