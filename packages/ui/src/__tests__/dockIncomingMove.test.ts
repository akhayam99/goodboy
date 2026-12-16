import { describe, expect, it } from 'vitest';
import { dockLayoutAfterMove } from '../dockLayoutAfterMove';
import { dockFootZonesOf, type DockFoot } from '../dockFootZonesOf';
import type { DockZoneShared } from '../dockDropZonesOf';

const COLUMNS = [['terminal'], ['browser']];

type MoveParams = {
  readonly target: Parameters<typeof dockLayoutAfterMove>[0]['target'];
  readonly bottom?: ReadonlyArray<string>;
};

const incoming = ({ target, bottom = [] }: MoveParams) =>
  dockLayoutAfterMove({
    columns: COLUMNS,
    groups: {},
    bottom,
    key: 'pull-request',
    unit: 'panel',
    target,
    isIncoming: true,
  });

describe('a card dropped into the dock', () => {
  it('opens as a column beside a cell', () => {
    expect(incoming({ target: { at: 'beside', key: 'browser', side: 'after' } })).toEqual({
      columns: [['terminal'], ['browser'], ['pull-request']],
      groups: {},
      bottom: [],
    });
  });

  it('opens above or below a cell in the same column', () => {
    expect(incoming({ target: { at: 'below', key: 'terminal' } })?.columns).toEqual([
      ['terminal', 'pull-request'],
      ['browser'],
    ]);
  });

  it('joins a cell as a tab without removing anything', () => {
    expect(incoming({ target: { at: 'tab', key: 'browser' } })).toEqual({
      columns: COLUMNS,
      groups: { browser: ['browser', 'pull-request'] },
      bottom: [],
    });
  });

  it('opens under the page as a bottom tool', () => {
    expect(incoming({ target: { at: 'bottom', index: 0 } })?.bottom).toEqual(['pull-request']);
  });

  it('never swaps with a cell', () => {
    expect(incoming({ target: { at: 'swap', key: 'browser' } })).toBeNull();
  });
});

const PAGE = { x: 0, y: 0, width: 800, height: 700 };
const EMPTY_FOOT: DockFoot = { page: PAGE, region: null, cells: [], height: 280, stageCells: 1 };

const shared = (overrides: Partial<DockZoneShared> = {}): DockZoneShared => ({
  dragKey: 'pull-request',
  unit: 'panel',
  columns: COLUMNS,
  groups: {},
  bottom: [],
  canDrop: () => true,
  ...overrides,
});

describe('the page foot for a card', () => {
  it('offers a landing under the page when the dock is empty of foot tools', () => {
    expect(
      dockFootZonesOf({ shared: shared({ isIncoming: true }), foot: EMPTY_FOOT, hasDock: false }),
    ).not.toEqual([]);
  });

  it('offers nothing for a tool already in the dock without a foot', () => {
    expect(dockFootZonesOf({ shared: shared(), foot: EMPTY_FOOT, hasDock: false })).toEqual([]);
  });
});
