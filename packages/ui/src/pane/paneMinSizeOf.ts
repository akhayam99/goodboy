import { paneIsPlaceId } from './paneIsPlaceId';
import { PANE_LIMITS } from './paneLimits';
import type { PaneAxis, PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly axis: PaneAxis;
};

const VIEW_MIN_PX = {
  row: PANE_LIMITS.minWidthPx,
  column: PANE_LIMITS.minHeightPx,
} as const satisfies Record<PaneAxis, number>;

const TOOL_MIN_PX = {
  row: PANE_LIMITS.guestMinWidthPx,
  column: PANE_LIMITS.guestMinHeightPx,
} as const satisfies Record<PaneAxis, number>;

export const paneMinSizeOf = ({ tree, axis }: Params): number => {
  if (tree.kind !== 'split') {
    return tree.kind === 'tool'
      ? TOOL_MIN_PX[axis]
      : axis === 'row' && paneIsPlaceId({ id: tree.id })
        ? PANE_LIMITS.placeMinWidthPx
        : VIEW_MIN_PX[axis];
  }
  const sizes = tree.children.map((child) => paneMinSizeOf({ tree: child, axis }));
  return tree.axis === axis
    ? sizes.reduce((sum, size) => sum + size, 0) + PANE_LIMITS.gapPx * (sizes.length - 1)
    : Math.max(0, ...sizes);
};
