import { traceFixerOf } from './traceFixerOf';
import type { TraceFoldKind } from './traceFoldTypes';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly foldKind: TraceFoldKind;
  readonly nodes: ReadonlyArray<TraceNode>;
  readonly all: ReadonlyArray<TraceNode>;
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
  return `, ${failed.length} not ok${isFixed ? ', fixed by a later agent' : ''}`;
};

export const traceFoldLabelOf = ({ foldKind, nodes, all }: Params): string => {
  if (foldKind === 'waiting') {
    return `${nodes.length} more steps`;
  }
  return `${traceAgentsWordOf({ count: nodes.length })} done${fixedWordOf({ nodes, all })}`;
};
