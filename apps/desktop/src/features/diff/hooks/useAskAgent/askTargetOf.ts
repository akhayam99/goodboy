import type { Agent, AgentId } from '@goodboy/types';
import { classifyAgent, type AgentKind } from '../../../session/agent-kind';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly rootAgentIds: ReadonlyArray<AgentId>;
  readonly selectedAgentId: AgentId | null;
  readonly preferKind?: AgentKind;
};

export const askTargetOf = ({
  agents,
  rootAgentIds,
  selectedAgentId,
  preferKind,
}: Params): Agent | null => {
  const preferred =
    preferKind === undefined
      ? undefined
      : agents.find((agent) => classifyAgent({ agent, override: null }) === preferKind);
  if (preferred !== undefined) {
    return preferred;
  }
  const leads = rootAgentIds.flatMap((id) => agents.find((agent) => agent.id === id) ?? []);
  const lead = leads.find((agent) => agent.id === selectedAgentId) ?? leads[0];
  if (lead !== undefined) {
    return lead;
  }
  return agents.find((agent) => agent.id === selectedAgentId) ?? agents[0] ?? null;
};
