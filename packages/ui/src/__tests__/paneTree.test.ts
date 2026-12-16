import { describe, expect, it } from 'vitest';
import { PANE_LIMITS } from '../pane/paneLimits';
import { paneFitOf } from '../pane/paneFitOf';
import { paneInsertBeside } from '../pane/paneInsertBeside';
import { paneLeavesOf } from '../pane/paneLeavesOf';
import { paneNeighbourOf } from '../pane/paneNeighbourOf';
import { paneRectsOf } from '../pane/paneRectsOf';
import { paneRemove } from '../pane/paneRemove';
import { paneSwap } from '../pane/paneSwap';
import { paneWeightsAfterDrag } from '../pane/paneWeightsAfterDrag';
import { paneWithWeights } from '../pane/paneWithWeights';
import { paneZoneAt } from '../pane/paneZoneAt';
import type { PaneNode } from '../pane/paneTree';

const SMALL = { width: 1100 - 232, height: 760 - 40 };
const LARGE = { width: 1440 - 232 - 340, height: 900 - 40 };
const WIDE = { width: 1440, height: 900 - 40 };

const leaf = (id: string): PaneNode => ({ kind: 'leaf', id });

const sumOf = (weights: ReadonlyArray<number>): number => weights.reduce((a, b) => a + b, 0);

const rowOf = (ids: ReadonlyArray<string>): PaneNode => {
  const [first] = ids;
  let tree = leaf(first ?? 'a');
  ids.slice(1).forEach((id, index) => {
    tree = paneInsertBeside({ tree, anchorId: ids[index] ?? 'a', id, side: 'right' });
  });
  return tree;
};

describe('pane tree', () => {
  it('splits a leaf into two halves', () => {
    const tree = paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'right' });
    expect(paneLeavesOf({ tree }).map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(tree.kind === 'split' && tree.weights).toEqual([0.5, 0.5]);
  });

  it('puts a left or top insert before the anchor', () => {
    const left = paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'left' });
    const top = paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'top' });
    expect(paneLeavesOf({ tree: left }).map((entry) => entry.id)).toEqual(['b', 'a']);
    expect(top.kind === 'split' && top.axis).toBe('column');
  });

  it('keeps one row when a third cell goes beside the same axis', () => {
    const tree = rowOf(['a', 'b', 'c']);
    expect(tree.kind === 'split' && tree.children).toHaveLength(3);
    expect(tree.kind === 'split' && sumOf(tree.weights)).toBeCloseTo(1);
  });

  it('nests a column inside a row', () => {
    const row = rowOf(['a', 'b']);
    const tree = paneInsertBeside({ tree: row, anchorId: 'b', id: 'c', side: 'bottom' });
    expect(tree.kind === 'split' && tree.axis).toBe('row');
    expect(tree.kind === 'split' && tree.children[1]?.kind).toBe('split');
  });

  it('removes a leaf and collapses to the last one', () => {
    const tree = rowOf(['a', 'b']);
    expect(paneRemove({ tree, id: 'b' })).toEqual(leaf('a'));
    expect(paneRemove({ tree: leaf('a'), id: 'a' })).toBeNull();
  });

  it('renormalizes weights after a removal', () => {
    const tree = paneRemove({ tree: rowOf(['a', 'b', 'c']), id: 'b' });
    expect(tree?.kind === 'split' && sumOf(tree.weights)).toBeCloseTo(1);
  });

  it('swaps two leaves in place', () => {
    const tree = paneSwap({ tree: rowOf(['a', 'b']), first: 'a', second: 'b' });
    expect(paneLeavesOf({ tree }).map((entry) => entry.id)).toEqual(['b', 'a']);
  });

  it('sets the weights at a path', () => {
    const tree = paneWithWeights({ tree: rowOf(['a', 'b']), path: [], weights: [0.3, 0.7] });
    expect(tree.kind === 'split' && tree.weights).toEqual([0.3, 0.7]);
  });

  it('turns a dragged size into weights that still add up', () => {
    const next = paneWeightsAfterDrag({ weights: [0.5, 0.5], index: 0, size: 300, room: 1000 });
    expect(next[0]).toBeCloseTo(0.3);
    expect(sumOf(next)).toBeCloseTo(1);
  });

  it('finds the neighbour on each side', () => {
    const tree = paneInsertBeside({
      tree: rowOf(['a', 'b']),
      anchorId: 'b',
      id: 'c',
      side: 'bottom',
    });
    expect(paneNeighbourOf({ tree, fromId: 'a', side: 'right' })).toBe('b');
    expect(paneNeighbourOf({ tree, fromId: 'c', side: 'top' })).toBe('b');
    expect(paneNeighbourOf({ tree, fromId: 'c', side: 'left' })).toBe('a');
    expect(paneNeighbourOf({ tree, fromId: 'a', side: 'left' })).toBeNull();
  });
});

describe('pane fit', () => {
  it('fits two cells at 1100x760 with the sidebar', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b']), ...SMALL })).toBe('fits');
  });

  it('refuses a third cell in a row at 1100x760', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b', 'c']), ...SMALL })).toBe('narrow');
  });

  it('fits two cells at 1440x900 with the sidebar and a Terminal on the right', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b']), ...LARGE })).toBe('fits');
  });

  it('refuses three in a row at 1440x900 with a Terminal', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b', 'c']), ...LARGE })).toBe('narrow');
  });

  it('fits three in a row at 1440x900 with the sidebar hidden and no Terminal', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b', 'c']), ...WIDE })).toBe('fits');
  });

  it('refuses more than three in a row, two in a column and four in all', () => {
    expect(paneFitOf({ tree: rowOf(['a', 'b', 'c', 'd']), width: 4000, height: 2000 })).toBe(
      'rowFull',
    );
    const column = paneInsertBeside({
      tree: paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'bottom' }),
      anchorId: 'b',
      id: 'c',
      side: 'bottom',
    });
    expect(paneFitOf({ tree: column, width: 4000, height: 4000 })).toBe('columnFull');
    const five = paneInsertBeside({
      tree: paneInsertBeside({
        tree: paneInsertBeside({
          tree: paneInsertBeside({
            tree: paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'right' }),
            anchorId: 'a',
            id: 'c',
            side: 'bottom',
          }),
          anchorId: 'b',
          id: 'd',
          side: 'bottom',
        }),
        anchorId: 'b',
        id: 'e',
        side: 'right',
      }),
      anchorId: 'a',
      id: 'f',
      side: 'right',
    });
    expect(paneFitOf({ tree: five, width: 4000, height: 4000 })).toBe('full');
  });

  it('refuses a short column', () => {
    const column = paneInsertBeside({ tree: leaf('a'), anchorId: 'a', id: 'b', side: 'bottom' });
    expect(paneFitOf({ tree: column, width: 900, height: 600 })).toBe('short');
    expect(paneFitOf({ tree: column, width: 900, height: 760 })).toBe('fits');
  });

  it('lays cells out with the 8px gap and the minimum size', () => {
    const rects = paneRectsOf({ tree: rowOf(['a', 'b']), ...SMALL });
    const [first, second] = rects;
    expect((second?.x ?? 0) - ((first?.x ?? 0) + (first?.width ?? 0))).toBe(PANE_LIMITS.gapPx);
    expect(first?.width).toBeGreaterThanOrEqual(PANE_LIMITS.minWidthPx);
  });
});

type PointParams = {
  readonly x: number;
  readonly y: number;
};

describe('pane zones', () => {
  const rect = { x: 0, y: 0, width: 800, height: 600 };
  const cells = [{ id: 'a', rect }];
  const at = ({ x, y }: PointParams) => paneZoneAt({ cells, seams: [], x, y, previous: null });

  it('finds the right edge', () => {
    const zone = at({ x: 790, y: 300 });
    expect(zone?.kind === 'edge' && zone.side).toBe('right');
    expect(zone?.rect.width).toBe(400);
  });

  it('finds the bottom edge', () => {
    const zone = at({ x: 400, y: 590 });
    expect(zone?.kind === 'edge' && zone.side).toBe('bottom');
  });

  it('finds the top and the left edge, the head included', () => {
    const top = at({ x: 400, y: 20 });
    const left = at({ x: 10, y: 300 });
    expect(top?.kind === 'edge' && top.side).toBe('top');
    expect(top?.rect.height).toBe(300);
    expect(left?.kind === 'edge' && left.side).toBe('left');
  });

  it('replaces in the middle of the cell', () => {
    const zone = at({ x: 400, y: 300 });
    expect(zone?.kind === 'swap' && zone.targetId).toBe('a');
    expect(zone?.rect).toEqual(rect);
  });

  it('keeps the same five zones on a small cell', () => {
    const narrow = [{ id: 'a', rect: { x: 0, y: 0, width: 400, height: 320 } }];
    const edge = paneZoneAt({ cells: narrow, seams: [], x: 90, y: 160, previous: null });
    const middle = paneZoneAt({ cells: narrow, seams: [], x: 125, y: 160, previous: null });
    expect(edge?.kind === 'edge' && edge.side).toBe('left');
    expect(middle?.kind).toBe('swap');
  });

  it('has no zone outside the content', () => {
    expect(at({ x: 900, y: 300 })).toBeNull();
  });

  it('holds the previous zone for 8 px past its band', () => {
    const previous = at({ x: 790, y: 300 });
    const held = paneZoneAt({ cells, seams: [], x: 800 - 160 - 6, y: 300, previous });
    const left = paneZoneAt({ cells, seams: [], x: 800 - 160 - 12, y: 300, previous });
    expect(held).toBe(previous);
    expect(left?.kind).toBe('swap');
  });

  it('leaves the middle for an edge band of the same cell', () => {
    const previous = at({ x: 400, y: 300 });
    const right = paneZoneAt({ cells, seams: [], x: 760, y: 300, previous });
    const held = paneZoneAt({ cells, seams: [], x: 800 - 160 + 4, y: 300, previous });
    expect(right?.kind === 'edge' && right.side).toBe('right');
    expect(held).toBe(previous);
  });
});
