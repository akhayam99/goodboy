import { describe, expect, it } from 'vitest';
import { paneGutterLimitsOf } from '../pane/paneGutterLimitsOf';
import { paneGuttersOf } from '../pane/paneGuttersOf';
import { paneInsertNode } from '../pane/paneInsertNode';
import { paneIsGridOf } from '../pane/paneIsGridOf';
import { paneRectsOf } from '../pane/paneRectsOf';
import { PANE_ROOT_ID } from '../pane/paneRootId';
import type { PaneAnyLeaf, PaneNode, PaneSplit } from '../pane/paneTree';

const LEDGER: PaneAnyLeaf = { kind: 'leaf', id: 'ledger-core' };
const NOTIFY: PaneAnyLeaf = { kind: 'leaf', id: 'notify-relay' };
const PAYMENTS: PaneAnyLeaf = { kind: 'leaf', id: 'payments-api' };
const TERMINAL: PaneAnyLeaf = { kind: 'tool', key: 'terminal' };

type RowParams = {
  readonly children: ReadonlyArray<PaneNode>;
  readonly weights: ReadonlyArray<number>;
};

const rowOf = ({ children, weights }: RowParams): PaneSplit => ({
  kind: 'split',
  axis: 'row',
  weights,
  children,
});

type WidthsParams = {
  readonly tree: PaneNode;
  readonly width: number;
};

const widthsOf = ({ tree, width }: WidthsParams): ReadonlyArray<number> =>
  paneRectsOf({ tree, width, height: 800 }).map((rect) => Math.round(rect.width));

const weightsOf = ({ tree }: { readonly tree: PaneNode }): ReadonlyArray<number> =>
  tree.kind === 'split' ? tree.weights.map((weight) => Number(weight.toFixed(3))) : [];

describe('the sizes the cells are drawn at', () => {
  it('keeps the saved sizes while every cell has its minimum', () => {
    const tree = rowOf({ children: [LEDGER, NOTIFY], weights: [0.6, 0.4] });

    expect(widthsOf({ tree, width: 1208 })).toEqual([720, 480]);
  });

  it('takes the missing room from the cells that have some', () => {
    const tree = rowOf({
      children: [TERMINAL, LEDGER, NOTIFY],
      weights: [1 / 3, 1 / 3, 1 / 3],
    });

    expect(widthsOf({ tree, width: 1200 })).toEqual([384, 400, 400]);
  });

  it('keeps the saved sizes when nothing fits, so the caller can tell', () => {
    const tree = rowOf({ children: [LEDGER, NOTIFY], weights: [0.5, 0.5] });

    expect(widthsOf({ tree, width: 608 })).toEqual([300, 300]);
  });
});

describe('a cell that arrives', () => {
  it('shares evenly while nobody changed a size', () => {
    const tree = rowOf({ children: [LEDGER, NOTIFY], weights: [0.5, 0.5] });

    expect(
      weightsOf({
        tree: paneInsertNode({ tree, anchorId: 'notify-relay', incoming: PAYMENTS, side: 'right' }),
      }),
    ).toEqual([0.333, 0.333, 0.333]);
  });

  it('halves only its neighbour once a size was changed by hand', () => {
    const tree = rowOf({ children: [LEDGER, NOTIFY], weights: [0.7, 0.3] });

    expect(
      weightsOf({
        tree: paneInsertNode({ tree, anchorId: 'ledger-core', incoming: PAYMENTS, side: 'left' }),
      }),
    ).toEqual([0.35, 0.35, 0.3]);
  });

  it('goes beside the whole page at the root', () => {
    const tree = rowOf({ children: [LEDGER, NOTIFY], weights: [0.5, 0.5] });
    const above = paneInsertNode({
      tree,
      anchorId: PANE_ROOT_ID,
      incoming: TERMINAL,
      side: 'top',
    });
    const left = paneInsertNode({
      tree,
      anchorId: PANE_ROOT_ID,
      incoming: TERMINAL,
      side: 'left',
    });

    expect(above).toMatchObject({ axis: 'column', children: [TERMINAL, tree] });
    expect(left).toMatchObject({ axis: 'row', children: [TERMINAL, LEDGER, NOTIFY] });
  });
});

describe('a divider', () => {
  it('stops at the minimum of each side, a tool being narrower than a session', () => {
    const tree = rowOf({ children: [TERMINAL, LEDGER], weights: [0.5, 0.5] });
    const [gutter] = paneGuttersOf({ tree, width: 1208, height: 800 });
    if (gutter === undefined) {
      throw new Error('two cells have a divider');
    }

    expect(paneGutterLimitsOf({ tree, gutter })).toEqual({ min: 320, max: 800 });
  });
});

describe('a grid', () => {
  it('starts at two cells, one of them a view', () => {
    expect(paneIsGridOf({ tree: null })).toBe(false);
    expect(paneIsGridOf({ tree: LEDGER })).toBe(false);
    expect(paneIsGridOf({ tree: TERMINAL })).toBe(false);
    expect(
      paneIsGridOf({ tree: rowOf({ children: [TERMINAL, LEDGER], weights: [0.5, 0.5] }) }),
    ).toBe(true);
  });
});
