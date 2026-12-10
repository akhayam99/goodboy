import { PANE_LIMITS } from './paneLimits';
import { paneLeavesOf } from './paneLeavesOf';
import { paneRectsOf } from './paneRectsOf';
import type { PaneNode } from './paneTree';

export type PaneFit = 'fits' | 'full' | 'rowFull' | 'columnFull' | 'narrow' | 'short';

type Params = {
  readonly tree: PaneNode;
  readonly width: number;
  readonly height: number;
};

type NodeParams = {
  readonly node: PaneNode;
};

const isOverfull = ({ node }: NodeParams): PaneFit | null => {
  if (node.kind === 'leaf') {
    return null;
  }
  const limit = node.axis === 'row' ? PANE_LIMITS.maxInRow : PANE_LIMITS.maxInColumn;
  if (node.children.length > limit) {
    return node.axis === 'row' ? 'rowFull' : 'columnFull';
  }
  for (const child of node.children) {
    const found = isOverfull({ node: child });
    if (found !== null) {
      return found;
    }
  }
  return null;
};

export const paneFitOf = ({ tree, width, height }: Params): PaneFit => {
  if (paneLeavesOf({ tree }).length > PANE_LIMITS.maxCells) {
    return 'full';
  }
  const overfull = isOverfull({ node: tree });
  if (overfull !== null) {
    return overfull;
  }
  const rects = paneRectsOf({ tree, width, height });
  if (rects.some((rect) => Math.round(rect.width) < PANE_LIMITS.minWidthPx)) {
    return 'narrow';
  }
  if (rects.some((rect) => Math.round(rect.height) < PANE_LIMITS.minHeightPx)) {
    return 'short';
  }
  return 'fits';
};
