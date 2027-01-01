import { isValidElement, type ReactElement, type ReactNode } from 'react';

export type KeptElements = Map<string, ReactElement>;

type KeepParams = {
  readonly kept: KeptElements;
  readonly nodes: ReadonlyArray<ReactNode>;
};

type PairParams = {
  readonly before: unknown;
  readonly after: unknown;
};

const isSameProps = ({ before, after }: PairParams): boolean => {
  if (
    typeof before !== 'object' ||
    typeof after !== 'object' ||
    before === null ||
    after === null
  ) {
    return false;
  }
  const keys = Object.keys(after);
  return (
    keys.length === Object.keys(before).length &&
    keys.every((key) =>
      isSameNode({ before: Reflect.get(before, key), after: Reflect.get(after, key) }),
    )
  );
};

const isSameNode = ({ before, after }: PairParams): boolean => {
  if (Object.is(before, after)) {
    return true;
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    return (
      before.length === after.length &&
      before.every((node: unknown, index) => isSameNode({ before: node, after: after[index] }))
    );
  }
  return (
    isValidElement(before) &&
    isValidElement(after) &&
    before.type === after.type &&
    before.key === after.key &&
    isSameProps({ before: before.props, after: after.props })
  );
};

export const keptElementsOf = ({ kept, nodes }: KeepParams): ReadonlyArray<ReactNode> => {
  const used = new Set<string>();
  const next = nodes.map((node) => {
    if (!isValidElement(node) || node.key === null) {
      return node;
    }
    used.add(node.key);
    const before = kept.get(node.key);
    if (before !== undefined && isSameNode({ before, after: node })) {
      return before;
    }
    kept.set(node.key, node);
    return node;
  });
  for (const key of kept.keys()) {
    if (!used.has(key)) {
      kept.delete(key);
    }
  }
  return next;
};
