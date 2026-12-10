import { traceFixerOf } from './traceFixerOf';
import type { TraceFoldKind } from './traceFoldTypes';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly foldKind: TraceFoldKind;
  readonly nodes: ReadonlyArray<TraceNode>;
  readonly all: ReadonlyArray<TraceNode>;
  readonly leadCount: number;
};

type NodesParams = {
  readonly nodes: ReadonlyArray<TraceNode>;
};

type CountParams = {
  readonly count: number;
};

const traceAgentsWordOf = ({ count }: CountParams): string =>
  count === 1 ? '1 agent' : `${count} agents`;

const fixedWordOf = ({ nodes, all }: Pick<Params, 'nodes' | 'all'>): string => {
  const failed = nodes.filter((node) => node.state === 'notOk');
  if (failed.length === 0) {
    return '';
  }
  const isFixed = failed.every((node) => traceFixerOf({ node, all }) !== null);
  return ` · ${failed.length} not ok${isFixed ? ', fixed by a later agent' : ''}`;
};

const changedWordOf = ({ count }: CountParams): string => {
  if (count === 0) {
    return '';
  }
  return count === 1 ? ' · plan changed once' : ` · plan changed ${count} times`;
};

export const traceFoldLabelOf = ({ foldKind, nodes, all, leadCount }: Params): string => {
  if (foldKind === 'waiting') {
    const named = nodes.map((node) => node.title).join(', ');
    return `${nodes.length} more waiting: ${named}`;
  }
  const fixed = fixedWordOf({ nodes, all });
  if (foldKind === 'all') {
    return `All ${traceAgentsWordOf({ count: nodes.length })} done${fixed}${changedWordOf({ count: leadCount })}`;
  }
  return `${traceAgentsWordOf({ count: nodes.length })} done${fixed}`;
};
