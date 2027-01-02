import { PANE_LIMITS } from './paneLimits';
import { paneSharesOf } from './paneSharesOf';
import type { PaneAxis, PaneNode, PanePath, PaneRect } from './paneTree';

export type PaneGutter = {
  readonly path: PanePath;
  readonly index: number;
  readonly axis: PaneAxis;
  readonly rect: PaneRect;
  readonly weights: ReadonlyArray<number>;
  readonly room: number;
};

type Params = {
  readonly tree: PaneNode | null;
  readonly width: number;
  readonly height: number;
};

type NodeParams = {
  readonly node: PaneNode;
  readonly rect: PaneRect;
  readonly path: PanePath;
};

const guttersIn = ({ node, rect, path }: NodeParams): ReadonlyArray<PaneGutter> => {
  if (node.kind !== 'split') {
    return [];
  }
  const gap = PANE_LIMITS.gapPx;
  const isRow = node.axis === 'row';
  const room = (isRow ? rect.width : rect.height) - gap * (node.children.length - 1);
  const shares = paneSharesOf({ node, room });
  let cursor = isRow ? rect.x : rect.y;
  return node.children.flatMap((child, index) => {
    const size = room * (shares[index] ?? 0);
    const childRect: PaneRect = isRow
      ? { x: cursor, y: rect.y, width: size, height: rect.height }
      : { x: rect.x, y: cursor, width: rect.width, height: size };
    const own: ReadonlyArray<PaneGutter> =
      index === node.children.length - 1
        ? []
        : [
            {
              path,
              index,
              axis: node.axis,
              rect: isRow
                ? { x: cursor + size, y: rect.y, width: gap, height: rect.height }
                : { x: rect.x, y: cursor + size, width: rect.width, height: gap },
              weights: shares,
              room,
            },
          ];
    cursor += size + gap;
    return [...own, ...guttersIn({ node: child, rect: childRect, path: [...path, index] })];
  });
};

export const paneGuttersOf = ({ tree, width, height }: Params): ReadonlyArray<PaneGutter> =>
  tree === null ? [] : guttersIn({ node: tree, rect: { x: 0, y: 0, width, height }, path: [] });
