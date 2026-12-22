import { PANE_LIMITS } from './paneLimits';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
};

type NodeParams = {
  readonly node: PaneNode;
};

const minOf = ({ node }: NodeParams): number => {
  if (node.kind === 'leaf') {
    return PANE_LIMITS.minWidthPx;
  }
  if (node.kind === 'tool') {
    return PANE_LIMITS.guestMinWidthPx;
  }
  const sizes = node.children.map((child) => minOf({ node: child }));
  if (node.axis === 'column') {
    return Math.max(0, ...sizes);
  }
  const shares = sizes.map((size, index) => {
    const weight = node.weights[index] ?? 0;
    return weight > 0 ? size / weight : size;
  });
  return Math.round(Math.max(0, ...shares)) + PANE_LIMITS.gapPx * (sizes.length - 1);
};

export const paneMinWidthOf = ({ tree }: Params): number =>
  tree === null ? 0 : minOf({ node: tree });
