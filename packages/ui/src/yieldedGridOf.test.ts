import { describe, expect, it, vi } from 'vitest';
import type { DockGridCell, DockGridSpec } from './dockGridSpec';
import { DRAWER_TIERS } from './drawerGeometry';
import { yieldedGridOf } from './yieldedGridOf';

const cellOf = (key: string, extra: Partial<DockGridCell> = {}): DockGridCell => ({
  key,
  sizing: 'tool',
  savedWidth: 480,
  ...extra,
});

const specOf = (overrides: Partial<DockGridSpec> = {}): DockGridSpec => ({
  columns: [[cellOf('terminal')], [cellOf('browser'), cellOf('ask')]],
  bottom: { cells: [cellOf('scripts')], height: null },
  focus: 'terminal',
  onFocus: vi.fn(),
  onMove: vi.fn(),
  onResize: vi.fn(),
  onMaximize: vi.fn(),
  onRestore: vi.fn(),
  ...overrides,
});

const WIDE = DRAWER_TIERS.tool.max;

describe('yieldedGridOf', () => {
  it('changes nothing while the page keeps its room', () => {
    const spec = specOf();

    expect(yieldedGridOf({ spec, isPageYielded: false })).toEqual({
      spec,
      isYielded: false,
      isMaximized: false,
    });
    expect(yieldedGridOf({ spec: null, isPageYielded: true }).spec).toBeNull();
  });

  it('keeps only the maximized cell, as wide as it can be, with no moves and no widths', () => {
    const result = yieldedGridOf({ spec: specOf({ maximized: 'ask' }), isPageYielded: false });

    expect(result.isMaximized).toBe(true);
    expect(result.isYielded).toBe(true);
    expect(result.spec?.columns).toEqual([[cellOf('ask', { savedWidth: WIDE })]]);
    expect(result.spec?.bottom).toBeUndefined();
    expect(result.spec?.onMove).toBeUndefined();
    expect(result.spec?.onResize).toBeUndefined();
    expect(result.spec?.onRestore).toBeDefined();
  });

  it('finds a maximized tool in the region under the page and inside a tabbed cell', () => {
    const under = yieldedGridOf({ spec: specOf({ maximized: 'scripts' }), isPageYielded: false });
    expect(under.spec?.columns.flat().map((cell) => cell.key)).toEqual(['scripts']);

    const tabbed = specOf({
      columns: [
        [
          cellOf('terminal', {
            tabs: { keys: ['terminal', 'monitoring'], active: 'terminal', members: [] },
          }),
        ],
      ],
      maximized: 'monitoring',
    });
    expect(
      yieldedGridOf({ spec: tabbed, isPageYielded: false })
        .spec?.columns.flat()
        .map((cell) => cell.key),
    ).toEqual(['terminal']);
  });

  it('ignores a maximized key that is not open', () => {
    const spec = specOf({ maximized: 'monitoring' });

    expect(yieldedGridOf({ spec, isPageYielded: false })).toEqual({
      spec,
      isYielded: false,
      isMaximized: false,
    });
  });

  it('gives every open tool the room when the page has nothing to show, under-page tools in a column', () => {
    const result = yieldedGridOf({ spec: specOf(), isPageYielded: true });

    expect(result.isYielded).toBe(true);
    expect(result.isMaximized).toBe(false);
    expect(result.spec?.columns.map((column) => column.map((cell) => cell.key))).toEqual([
      ['terminal'],
      ['browser', 'ask'],
      ['scripts'],
    ]);
    expect(result.spec?.columns.flat().every((cell) => cell.savedWidth === WIDE)).toBe(true);
    expect(result.spec?.bottom).toBeUndefined();
    expect(result.spec?.onMove).toBeUndefined();
  });

  it('stacks an under-page tool on a short column when four columns are open', () => {
    const spec = specOf({
      columns: [[cellOf('a')], [cellOf('b')], [cellOf('c')], [cellOf('d'), cellOf('e')]],
    });

    expect(
      yieldedGridOf({ spec, isPageYielded: true }).spec?.columns.map((column) =>
        column.map((cell) => cell.key),
      ),
    ).toEqual([['a', 'scripts'], ['b'], ['c'], ['d', 'e']]);
  });

  it('does nothing when no tool is open', () => {
    const spec = specOf({ columns: [], bottom: undefined });

    expect(yieldedGridOf({ spec, isPageYielded: true }).isYielded).toBe(false);
  });
});
