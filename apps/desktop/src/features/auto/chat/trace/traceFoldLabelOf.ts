import type { TraceFoldKind } from './traceFoldTypes';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly foldKind: TraceFoldKind;
  readonly nodes: ReadonlyArray<TraceNode>;
  readonly all: ReadonlyArray<TraceNode>;
  readonly leadCount: number;
};

type NodeParams = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

type NodesParams = {
  readonly nodes: ReadonlyArray<TraceNode>;
};

type CountParams = {
  readonly count: number;
};

export const fixerOf = ({ node, all }: NodeParams): TraceNode | null =>
  all.find(
    (other) =>
      other.state === 'done' && node.settledAt !== null && other.createdAt >= node.settledAt,
  ) ?? null;

const agentsOf = ({ count }: CountParams): string => (count === 1 ? '1 agent' : `${count} agents`);

const stepRangeOf = ({ nodes }: NodesParams): string => {
  const first = nodes[0]?.step.number ?? 0;
  const last = nodes[nodes.length - 1]?.step.number ?? first;
  return first === last ? `Step ${first}` : `Steps ${first} to ${last}`;
};

const fixedWordOf = ({ nodes, all }: Pick<Params, 'nodes' | 'all'>): string => {
  const failed = nodes.filter((node) => node.state === 'notOk');
  if (failed.length === 0) {
    return '';
  }
  const fixers = failed.flatMap((node) => {
    const fixer = fixerOf({ node, all });
    return fixer === null ? [] : [fixer.step.label];
  });
  return ` · ${failed.length} not ok, fixed in ${fixers.join(', ')}`;
};

const changedWordOf = ({ count }: CountParams): string => {
  if (count === 0) {
    return '';
  }
  return count === 1 ? ' · plan changed once' : ` · plan changed ${count} times`;
};

export const traceFoldLabelOf = ({ foldKind, nodes, all, leadCount }: Params): string => {
  if (foldKind === 'waiting') {
    const named = nodes.map((node) => `${node.step.label} ${node.title}`).join(', ');
    return `${nodes.length} more waiting: ${named}`;
  }
  const fixed = fixedWordOf({ nodes, all });
  if (foldKind === 'all') {
    const steps = new Set(nodes.map((node) => node.step.number)).size;
    return `All ${steps} steps · ${agentsOf({ count: nodes.length })}${fixed}${changedWordOf({ count: leadCount })}`;
  }
  return `${stepRangeOf({ nodes })} done · ${agentsOf({ count: nodes.length })}${fixed}`;
};
