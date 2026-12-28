import type { AgentId } from '@goodboy/types';
import { traceIsSettledOkOf } from './traceIsSettledOkOf';
import type { TraceNode } from './traceTypes';

export type TraceProgressState =
  'done' | 'running' | 'waiting' | 'needsYou' | 'failed' | 'stopped' | 'leadHandling';

type Params = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
  readonly askingIds: ReadonlyArray<AgentId>;
};

export const traceProgressStateOf = ({ node, all, askingIds }: Params): TraceProgressState => {
  if (node.card !== null && askingIds.includes(node.card.childAgentId)) {
    return 'needsYou';
  }
  if (traceIsSettledOkOf({ node, all })) {
    return 'done';
  }
  const status = node.card?.status.state ?? null;
  if (status === 'returned') {
    return 'needsYou';
  }
  if (node.state === 'notOk') {
    return status === 'stopped' ? 'stopped' : 'failed';
  }
  return status === 'leadHandling' ? 'leadHandling' : node.state;
};
