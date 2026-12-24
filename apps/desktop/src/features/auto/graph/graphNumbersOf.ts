import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import type { GraphNode } from './graphNode';
import { numbersOf, type GraphNumber } from './numbersOf';
import { runParentsOf, type RunParents } from './runParentsOf';

type Params = {
  readonly view: AutoTreeView;
  readonly nodes: ReadonlyArray<GraphNode>;
};

export type GraphNumbers = Readonly<{
  numbers: ReadonlyMap<string, GraphNumber>;
  parents: RunParents;
  keyByDelegationId: ReadonlyMap<string, string>;
}>;

export const graphNumbersOf = ({ view, nodes }: Params): GraphNumbers => {
  const keyByDelegationId = new Map<string, string>();
  for (const node of nodes) {
    for (const attempt of node.attempts) {
      keyByDelegationId.set(attempt.id, node.key);
    }
  }
  const parents = runParentsOf({
    deliveredResults: view.deliveredResults,
    refusals: view.refusals ?? [],
    keyByDelegationId,
  });
  const numbers = numbersOf({
    entries: nodes.map((node) => ({
      key: node.key,
      createdAt: node.createdAt,
      order: node.order,
      parentKey: node.isFixedParent
        ? node.fixedParentKey
        : node.spawnRunId === null
          ? null
          : parents.parentKeyOf({ runId: node.spawnRunId }),
    })),
  });
  return { numbers, parents, keyByDelegationId };
};
