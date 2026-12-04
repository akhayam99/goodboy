import type { AgentId, AutoDelegationId } from '@goodboy/types';
import type { AgentKind } from '../../../session/agent-kind';

export type TraceStep = Readonly<{
  number: number;
  suffix: string;
  label: string;
}>;

export type TraceNodeState = 'done' | 'running' | 'notOk' | 'needsYou' | 'waiting';

export type TraceNode = Readonly<{
  key: string;
  delegationId: AutoDelegationId;
  childAgentId: AgentId;
  step: TraceStep;
  role: AgentKind;
  roleLabel: string;
  title: string;
  repo: string | null;
  state: TraceNodeState;
  word: string;
  isLive: boolean;
  said: string | null;
  needs: string | null;
  notes: ReadonlyArray<string>;
  changedFileCount: number;
  checksText: string | null;
  planChange: string | null;
  createdAt: number;
  settledAt: number | null;
}>;

export type TraceModel = Readonly<{
  name: string;
  isPlan: boolean;
  nodes: ReadonlyArray<TraceNode>;
  stepNumbers: ReadonlyArray<number>;
}>;

export type TraceItem =
  | Readonly<{ kind: 'node'; key: string; node: TraceNode }>
  | Readonly<{ kind: 'handoff'; key: string; to: string; text: string }>
  | Readonly<{ kind: 'lead'; key: string; text: string }>;
