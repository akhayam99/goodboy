import type { AutoDelegation } from '@goodboy/db';
import type { DelegationCardModel } from '../delegationCardOf';

export type TraceStep = Readonly<{
  number: number;
  suffix: string;
  label: string;
}>;

export type TraceNodeState = 'done' | 'running' | 'notOk' | 'needsYou' | 'waiting';

export type TraceNode = Readonly<{
  key: string;
  delegation: AutoDelegation | null;
  card: DelegationCardModel | null;
  step: TraceStep;
  isNumbered: boolean;
  title: string;
  state: TraceNodeState;
  said: string | null;
  notes: ReadonlyArray<string>;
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

export type TraceSegment = Readonly<{
  key: string;
  model: TraceModel;
  delegationIds: ReadonlySet<string>;
}>;

export type TraceItem =
  | Readonly<{ kind: 'node'; key: string; node: TraceNode }>
  | Readonly<{ kind: 'handoff'; key: string; to: string; text: string }>
  | Readonly<{ kind: 'lead'; key: string; text: string }>;
