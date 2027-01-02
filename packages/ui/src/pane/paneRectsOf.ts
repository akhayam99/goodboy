import { PANE_LIMITS } from './paneLimits';
import { paneSharesOf } from './paneSharesOf';
import type { PaneNode, PaneRect } from './paneTree';

export type PaneLeafRect = PaneRect & {
  readonly id: string;
  readonly isTool: boolean;
};

type Params = {
  readonly tree: PaneNode | null;
  readonly width: number;
  readonly height: number;
};

type NodeParams = {
  readonly node: PaneNode;
  readonly rect: PaneRect;
};

const rectsIn = ({ node, rect }: NodeParams): ReadonlyArray<PaneLeafRect> => {
  if (node.kind === 'leaf') {
    return [{ id: node.id, isTool: false, ...rect }];
  }
  if (node.kind === 'tool') {
    return [{ id: node.key, isTool: true, ...rect }];
  }
  const gaps = PANE_LIMITS.gapPx * (node.children.length - 1);
  const room = (node.axis === 'row' ? rect.width : rect.height) - gaps;
  const shares = paneSharesOf({ node, room });
  let cursor = node.axis === 'row' ? rect.x : rect.y;
  return node.children.flatMap((child, index) => {
    const size = room * (shares[index] ?? 0);
    const childRect: PaneRect =
      node.axis === 'row'
        ? { x: cursor, y: rect.y, width: size, height: rect.height }
        : { x: rect.x, y: cursor, width: rect.width, height: size };
    cursor += size + PANE_LIMITS.gapPx;
    return rectsIn({ node: child, rect: childRect });
  });
};

export const paneRectsOf = ({ tree, width, height }: Params): ReadonlyArray<PaneLeafRect> =>
  tree === null ? [] : rectsIn({ node: tree, rect: { x: 0, y: 0, width, height } });
