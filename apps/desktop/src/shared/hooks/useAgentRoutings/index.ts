import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Agent, AgentId, ProviderRunId, SessionId, TelemetryRecord } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import {
  agentRoutingOf,
  type AgentRouting,
} from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import type { ExecutedAgentRouting } from '../../../store/slices/turn/executedAgentRouting';

type Params = {
  readonly sessionId: SessionId;
  readonly agentIds: ReadonlyArray<AgentId>;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_RECORDS: ReadonlyArray<TelemetryRecord> = [];
const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];
const NO_RUN_IDS: ReadonlyArray<ProviderRunId> = [];
const NO_ROUTING: Readonly<Record<ProviderRunId, ExecutedAgentRouting>> = {};

export const useAgentRoutings = ({
  sessionId,
  agentIds,
}: Params): ReadonlyMap<AgentId, AgentRouting> => {
  const keepIds = useShallow((next: ReadonlyArray<AgentId>) => next);
  const ids = keepIds(agentIds);
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const records = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_RECORDS);
  const views = useAppStore((state) => state.autoTreeViews[sessionId] ?? NO_VIEWS);
  const histories = useAppStore(
    useShallow((state) => ids.map((id) => state.agentRunHistory[id] ?? NO_RUN_IDS)),
  );
  const routings = useAppStore(
    useShallow((state) => ids.map((id) => state.runRouting[id] ?? NO_ROUTING)),
  );
  return useMemo(() => {
    const agentById = new Map(agents.map((agent) => [agent.id, agent]));
    const delegations = views.flatMap((view) => view.delegations);
    return new Map(
      ids.map((id, index) => [
        id,
        agentRoutingOf({
          agent: agentById.get(id) ?? { id },
          delegations,
          runHistory: histories[index] ?? NO_RUN_IDS,
          records,
          liveRouting: routings[index] ?? NO_ROUTING,
        }),
      ]),
    );
  }, [agents, histories, ids, records, routings, views]);
};
