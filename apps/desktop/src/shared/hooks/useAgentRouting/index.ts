import { useMemo } from 'react';
import type { Agent, ProviderRunId, TelemetryRecord } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import {
  agentRoutingOf,
  type AgentRouting,
} from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import type { ExecutedAgentRouting } from '../../../store/slices/turn/executedAgentRouting';

type Params = {
  readonly agent: Agent | null;
};

const NO_RECORDS: ReadonlyArray<TelemetryRecord> = [];
const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];
const NO_RUN_IDS: ReadonlyArray<ProviderRunId> = [];
const NO_ROUTING: Readonly<Record<ProviderRunId, ExecutedAgentRouting>> = {};

export const useAgentRouting = ({ agent }: Params): AgentRouting | null => {
  const records = useAppStore((state) =>
    agent === null ? NO_RECORDS : (state.sessionTelemetry[agent.sessionId] ?? NO_RECORDS),
  );
  const views = useAppStore((state) =>
    agent === null ? NO_VIEWS : (state.autoTreeViews[agent.sessionId] ?? NO_VIEWS),
  );
  const runHistory = useAppStore((state) =>
    agent === null ? NO_RUN_IDS : (state.agentRunHistory[agent.id] ?? NO_RUN_IDS),
  );
  const liveRouting = useAppStore((state) =>
    agent === null ? NO_ROUTING : (state.runRouting[agent.id] ?? NO_ROUTING),
  );
  return useMemo(
    () =>
      agent === null
        ? null
        : agentRoutingOf({
            agent,
            delegations: views.flatMap((view) => view.delegations),
            runHistory,
            records,
            liveRouting,
          }),
    [agent, liveRouting, records, runHistory, views],
  );
};
