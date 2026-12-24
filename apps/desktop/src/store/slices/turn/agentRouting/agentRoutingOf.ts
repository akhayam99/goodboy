import type { AutoDelegation } from '@goodboy/db';
import type { Agent, ProviderName, ProviderRunId, TelemetryRecord } from '@goodboy/types';
import { chosenAgentRouting } from './chosenAgentRouting';
import { executedAgentRouting, type ExecutedAgentRouting } from '../executedAgentRouting';

export type AgentRouting = Readonly<{
  provider: ProviderName | null;
  model: string | null;
  effort: string | null;
  route: string | null;
}>;

type Params = {
  readonly agent: Pick<Agent, 'id' | 'runId' | 'providerOverride' | 'modelOverride' | 'effort'>;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly runHistory: ReadonlyArray<ProviderRunId>;
  readonly records: ReadonlyArray<TelemetryRecord>;
  readonly liveRouting: Readonly<Record<ProviderRunId, ExecutedAgentRouting>>;
};

export const agentRoutingOf = ({
  agent,
  delegations,
  runHistory,
  records,
  liveRouting,
}: Params): AgentRouting => {
  const chosen = chosenAgentRouting({ agent, delegations });
  const executed = executedAgentRouting({
    agentRunId: agent.runId ?? null,
    runHistory,
    records,
    liveRouting,
  });
  if (executed === null) {
    return {
      provider: chosen.providerOverride ?? null,
      model: chosen.modelOverride ?? null,
      effort: chosen.effort ?? null,
      route: null,
    };
  }
  return {
    provider: executed.provider,
    model: executed.model.trim() === '' ? null : executed.model,
    effort: executed.effort ?? chosen.effort ?? null,
    route: executed.route,
  };
};
