import type { AgentKind } from '../agent-kind';
import type { RunRouteResult } from './runRouteOf';

export type RunModelSlot =
  Readonly<{ kind: 'orchestrator' }> | Readonly<{ kind: 'agent'; agentKind: AgentKind }>;

type ResultParams = {
  readonly result: RunRouteResult;
};

type KeyParams = {
  readonly slot: RunModelSlot;
};

export const ORCHESTRATOR_SLOT: RunModelSlot = { kind: 'orchestrator' };

export const AUTO_AGENT_SLOT: RunModelSlot = { kind: 'agent', agentKind: 'auto' };

export const runModelSlotOf = ({ result }: ResultParams): RunModelSlot => {
  if (result.route.shape === 'plan') {
    return ORCHESTRATOR_SLOT;
  }
  return AUTO_AGENT_SLOT;
};

export const runModelSlotKeyOf = ({ slot }: KeyParams): string =>
  slot.kind === 'orchestrator' ? 'orchestrator' : `agent:${slot.agentKind}`;
