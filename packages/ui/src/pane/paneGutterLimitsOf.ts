import type { PaneGutter } from './paneGuttersOf';
import { paneMinSizeOf } from './paneMinSizeOf';
import type { PaneNode, PanePath } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly gutter: PaneGutter;
};

type PathParams = {
  readonly tree: PaneNode;
  readonly path: PanePath;
};

type Limits = {
  readonly min: number;
  readonly max: number;
};

const nodeAt = ({ tree, path }: PathParams): PaneNode | null => {
  const [head, ...rest] = path;
  if (head === undefined) {
    return tree;
  }
  const child = tree.kind === 'split' ? tree.children[head] : undefined;
  return child === undefined ? null : nodeAt({ tree: child, path: rest });
};

export const paneGutterLimitsOf = ({ tree, gutter }: Params): Limits => {
  const minOf = ({ path }: Pick<PathParams, 'path'>): number => {
    const node = nodeAt({ tree, path });
    return node === null ? 0 : paneMinSizeOf({ tree: node, axis: gutter.axis });
  };
  const first = gutter.weights[gutter.index] ?? 0;
  const next = gutter.weights[gutter.index + 1] ?? 0;
  const pair = (first + next) * gutter.room;
  const min = minOf({ path: [...gutter.path, gutter.index] });
  return { min, max: Math.max(min, pair - minOf({ path: [...gutter.path, gutter.index + 1] })) };
};
