import { PANE_LIMITS } from './paneLimits';
import { paneLeavesOf } from './paneLeavesOf';
import { paneRectsOf, type PaneLeafRect } from './paneRectsOf';
import { paneToolsOf } from './paneToolsOf';
import { paneMinSizeOf } from './paneMinSizeOf';
import type { PaneAxis, PaneNode } from './paneTree';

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
  readonly axis: PaneAxis;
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

const minOf = ({ rect, axis }: RectParams): number =>
  paneMinSizeOf({
    tree: rect.isTool ? { kind: 'tool', key: rect.id } : { kind: 'leaf', id: rect.id },
    axis,
  });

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
  if (rects.some((rect) => Math.round(rect.width) < minOf({ rect, axis: 'row' }))) {
    return 'narrow';
  }
  if (rects.some((rect) => Math.round(rect.height) < minOf({ rect, axis: 'column' }))) {
    return 'short';
  }
  return 'fits';
};
