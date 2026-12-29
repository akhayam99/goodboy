import type { Agent } from '@goodboy/types';
import { AGENT_KIND_META, classifyAgent, type AgentKind } from './agent-kind';

type Params = {
  readonly state: {
    readonly agentKindOverride?: Readonly<Record<string, AgentKind>>;
  };
  readonly agent: Agent;
};

export const agentNounOf = ({ state, agent }: Params): string =>
  AGENT_KIND_META[classifyAgent({ agent, override: state.agentKindOverride?.[agent.id] ?? null })]
    .noun;
