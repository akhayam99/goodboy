import type { TraceNode, TraceStep } from './traceTypes';

type Params = {
  readonly step: TraceStep;
  readonly title: string;
};

export const tracePlannedNodeOf = ({ step, title }: Params): TraceNode => ({
  key: `planned-${step.label}`,
  delegation: null,
  card: null,
  step,
  isNumbered: true,
  title,
  state: 'waiting',
  said: null,
  notes: [],
  planChange: null,
  createdAt: Number.MAX_SAFE_INTEGER,
  settledAt: null,
});
