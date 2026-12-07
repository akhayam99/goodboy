import type { Agent, AgentId, ProviderRunId, TelemetryRecord } from '@goodboy/types';
import { agentOwnSpendById } from '../../../shared/utils/agentOwnSpendById';
import { agentSpendById } from '../../../shared/utils/agentSpendById';

type Params = {
  readonly records: ReadonlyArray<TelemetryRecord>;
  readonly agents: ReadonlyArray<Agent>;
  readonly agentRunHistory: Readonly<Record<AgentId, ReadonlyArray<ProviderRunId>>>;
  readonly agentId: AgentId;
  readonly sinceMs?: number | null;
};

export type HelperSpend = Readonly<{
  agentId: AgentId;
  name: string;
  usd: number;
}>;

export type LeadSpend = Readonly<{
  ownUsd: number;
  runUsd: number;
  hasHelpers: boolean;
  isForRequest: boolean;
  helpers: ReadonlyArray<HelperSpend>;
}>;

export const leadSpendOf = ({
  records,
  agents,
  agentRunHistory,
  agentId,
  sinceMs = null,
}: Params): LeadSpend => {
  const counted =
    sinceMs === null
      ? records
      : records.filter((record) => Date.parse(record.recordedAt) >= sinceMs);
  const runSpend = agentSpendById({ records: counted, agents, agentRunHistory });
  const children = agents.filter((agent) => agent.parentAgentId === agentId);
  return {
    ownUsd: agentOwnSpendById({ records: counted, agents, agentRunHistory }).get(agentId) ?? 0,
    runUsd: runSpend.get(agentId) ?? 0,
    hasHelpers: children.length > 0,
    isForRequest: sinceMs !== null,
    helpers: children
      .map((agent) => ({ agentId: agent.id, name: agent.name, usd: runSpend.get(agent.id) ?? 0 }))
      .sort((left, right) => right.usd - left.usd),
  };
};
