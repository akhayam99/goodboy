import { PANE_LIMITS } from './paneLimits';
import { paneLeavesOf } from './paneLeavesOf';
import { paneRectsOf, type PaneLeafRect } from './paneRectsOf';
import { paneToolsOf } from './paneToolsOf';
import type { PaneNode } from './paneTree';

export type PaneFit =
  'fits' | 'full' | 'guestsFull' | 'rowFull' | 'columnFull' | 'narrow' | 'short';

type Params = {
  readonly tree: PaneNode;
  readonly width: number;
  readonly height: number;
};

type NodeParams = {
  readonly node: PaneNode;
};

type RectParams = {
  readonly rect: PaneLeafRect;
};

const isOverfull = ({ node }: NodeParams): PaneFit | null => {
  if (node.kind !== 'split') {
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

const minWidthOf = ({ rect }: RectParams): number =>
  rect.isTool ? PANE_LIMITS.guestMinWidthPx : PANE_LIMITS.minWidthPx;

const minHeightOf = ({ rect }: RectParams): number =>
  rect.isTool ? PANE_LIMITS.guestMinHeightPx : PANE_LIMITS.minHeightPx;

export const paneFitOf = ({ tree, width, height }: Params): PaneFit => {
  if (paneLeavesOf({ tree }).length > PANE_LIMITS.maxCells) {
    return 'full';
  }
  if (paneToolsOf({ tree }).length > PANE_LIMITS.maxGuests) {
    return 'guestsFull';
  }
  const overfull = isOverfull({ node: tree });
  if (overfull !== null) {
    return overfull;
  }
  const rects = paneRectsOf({ tree, width, height });
  if (rects.some((rect) => Math.round(rect.width) < minWidthOf({ rect }))) {
    return 'narrow';
  }
  if (rects.some((rect) => Math.round(rect.height) < minHeightOf({ rect }))) {
    return 'short';
  }
  return 'fits';
};
