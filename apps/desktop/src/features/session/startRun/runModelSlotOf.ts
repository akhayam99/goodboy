import type { AgentKind } from '../agent-kind';

export type RunModelSlot = Readonly<{ kind: 'agent'; agentKind: AgentKind }>;

type KeyParams = {
  readonly slot: RunModelSlot;
};

export const AUTO_AGENT_SLOT: RunModelSlot = { kind: 'agent', agentKind: 'auto' };

export const runModelSlotKeyOf = ({ slot }: KeyParams): string => `agent:${slot.agentKind}`;
