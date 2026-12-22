import { describe, expect, it } from 'vitest';
import { paneIsCrushedOf } from '../pane/paneIsCrushedOf';
import { paneMinWidthOf } from '../pane/paneMinWidthOf';
import type { PaneNode } from '../pane/paneTree';

type LeafParams = {
  readonly id: string;
};

const leaf = ({ id }: LeafParams): PaneNode => ({ kind: 'leaf', id });

type SplitParams = {
  readonly axis: 'row' | 'column';
  readonly children: ReadonlyArray<PaneNode>;
};

const split = ({ axis, children }: SplitParams): PaneNode => ({
  kind: 'split',
  axis,
  weights: children.map(() => 1 / children.length),
  children,
});

const PAIR = split({
  axis: 'row',
  children: [leaf({ id: 'ledger-core' }), leaf({ id: 'notify-relay' })],
});

describe('the room the stage needs', () => {
  it('adds the cells of a row and the gaps, and takes the widest of a column', () => {
    const stacked = split({ axis: 'column', children: [PAIR, leaf({ id: 'payments-api' })] });
    const withGuest = split({
      axis: 'row',
      children: [leaf({ id: 'ledger-core' }), { kind: 'tool', key: 'terminal' }],
    });

    expect(paneMinWidthOf({ tree: null })).toBe(0);
    expect(paneMinWidthOf({ tree: leaf({ id: 'ledger-core' }) })).toBe(400);
    expect(paneMinWidthOf({ tree: PAIR })).toBe(808);
    expect(paneMinWidthOf({ tree: stacked })).toBe(808);
    expect(paneMinWidthOf({ tree: withGuest })).toBe(728);
  });
});

describe('a saved tree that does not fit the room', () => {
  it('is crushed below the sum of its cell minimums and fine above it', () => {
    expect(paneIsCrushedOf({ tree: PAIR, width: 700, height: 600, wasCrushed: false })).toBe(true);
    expect(paneIsCrushedOf({ tree: PAIR, width: 900, height: 600, wasCrushed: false })).toBe(false);
  });

  it('is never crushed before the room is measured, or with no tree', () => {
    expect(paneIsCrushedOf({ tree: PAIR, width: 0, height: 0, wasCrushed: false })).toBe(false);
    expect(paneIsCrushedOf({ tree: null, width: 100, height: 100, wasCrushed: true })).toBe(false);
  });

  it('is crushed when the room is too short for two cells in a column', () => {
    const stacked = split({
      axis: 'column',
      children: [leaf({ id: 'ledger-core' }), leaf({ id: 'notify-relay' })],
    });

    expect(paneIsCrushedOf({ tree: stacked, width: 900, height: 500, wasCrushed: false })).toBe(
      true,
    );
  });

  it('comes back only once the room is a margin past the minimum', () => {
    expect(paneIsCrushedOf({ tree: PAIR, width: 808, height: 600, wasCrushed: false })).toBe(false);
    expect(paneIsCrushedOf({ tree: PAIR, width: 808, height: 600, wasCrushed: true })).toBe(true);
    expect(paneIsCrushedOf({ tree: PAIR, width: 820, height: 600, wasCrushed: true })).toBe(true);
    expect(paneIsCrushedOf({ tree: PAIR, width: 832, height: 600, wasCrushed: true })).toBe(false);
  });
});
