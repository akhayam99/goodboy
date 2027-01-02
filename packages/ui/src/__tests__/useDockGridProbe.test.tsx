// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { dockFitProbe } from '../dockFitProbe';
import { dockFloatProbe } from '../dockFloatProbe';
import { dockFrameProbe } from '../dockFrameProbe';
import { solveDock } from '../dockLayout';
import type { DockGridCell } from '../dockGridSpec';
import { useDockGrid } from '../useDockGrid';
import { useDrawerTierWidthSet } from '../useDrawerTierWidthSet';

type GridProps = {
  readonly keys: ReadonlyArray<string>;
};

const cellOf = ({ key }: { readonly key: string }): DockGridCell => ({ key, sizing: 'side' });

const mountGrid = ({ keys }: GridProps) =>
  renderHook(
    (props: GridProps) => {
      const tiers = useDrawerTierWidthSet({ onPreview: () => undefined });
      return useDockGrid({
        columns: props.keys.map((key) => [cellOf({ key })]),
        splits: {},
        cellCount: props.keys.length,
        onResize: () => undefined,
        columnWidth: 400,
        railWidth: 0,
        placement: 'auto',
        detail: { isShown: false, sizing: 'reader', savedWidth: 600 },
        tiers,
        route: { current: () => undefined },
        previewDock: () => undefined,
        solve: ({ columns }) => ({
          mode: columns.length > 1 ? 'push' : 'over',
          isStacked: false,
          isDetailOver: false,
          detail: null,
          columns: [],
        }),
        resizeLabel: 'Resize panel',
      });
    },
    { initialProps: { keys } },
  );

const foldsIntoOne = () => dockFitProbe.fits({ columns: [['terminal', 'browser']] });

afterEach(() => {
  cleanup();
});

describe('the fit probe of the dock', () => {
  it('stays unset while the dock holds one panel', () => {
    mountGrid({ keys: ['terminal'] });

    expect(foldsIntoOne()).toBe(true);
  });

  it('is kept when a dock with one panel mounts after the dock with two', () => {
    mountGrid({ keys: ['terminal', 'browser'] });
    mountGrid({ keys: ['monitoring'] });

    expect(foldsIntoOne()).toBe(false);
  });

  it('is published once the dock grows to two panels and dropped when it shrinks', () => {
    const grid = mountGrid({ keys: ['terminal'] });

    grid.rerender({ keys: ['terminal', 'browser'] });
    expect(foldsIntoOne()).toBe(false);

    grid.rerender({ keys: ['terminal'] });
    expect(foldsIntoOne()).toBe(true);
  });
});

type WidthProps = {
  readonly columnWidth: number | null;
};

const mountMeasured = ({ columnWidth }: WidthProps) =>
  renderHook(() => {
    const tiers = useDrawerTierWidthSet({ onPreview: () => undefined });
    return useDockGrid({
      columns: [],
      splits: {},
      cellCount: 0,
      onResize: () => undefined,
      columnWidth,
      railWidth: 0,
      placement: 'auto',
      detail: { isShown: false, sizing: 'reader', savedWidth: 600 },
      tiers,
      route: { current: () => undefined },
      previewDock: () => undefined,
      solve: solveDock,
      resizeLabel: 'Resize panel',
    });
  });

const TERMINAL_CELL = { key: 'terminal', sizing: 'tool' } as const;

describe('the float probe of the dock', () => {
  it('says a Terminal floats over the page in a main area of 1000 px, with an empty dock', () => {
    mountMeasured({ columnWidth: 1000 });

    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(true);
  });

  it('says a Terminal sits beside the page in a main area of 1300 px', () => {
    mountMeasured({ columnWidth: 1300 });

    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(false);
  });

  it('keeps a Terminal beside the page from 1104 px up, the page reserve plus its minimum', () => {
    mountMeasured({ columnWidth: 1103 });
    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(true);

    cleanup();
    mountMeasured({ columnWidth: 1104 });
    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(false);
  });

  it('answers no before the dock is measured and after it unmounts', () => {
    const grid = mountMeasured({ columnWidth: null });
    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(false);

    grid.unmount();
    expect(dockFloatProbe.floats({ columns: [[TERMINAL_CELL]] })).toBe(false);
  });
});

const mountFramed = ({ columnWidth }: WidthProps) =>
  renderHook(() => {
    const tiers = useDrawerTierWidthSet({ onPreview: () => undefined });
    return useDockGrid({
      columns: [[TERMINAL_CELL]],
      splits: {},
      cellCount: 1,
      onResize: () => undefined,
      columnWidth,
      railWidth: 0,
      placement: 'auto',
      detail: { isShown: false, sizing: 'reader', savedWidth: 600 },
      tiers,
      route: { current: () => undefined },
      previewDock: () => undefined,
      solve: solveDock,
      resizeLabel: 'Resize panel',
    });
  });

describe('the frame probe of the dock', () => {
  it('solves the same columns again under the page minimum it is asked for', () => {
    const grid = mountFramed({ columnWidth: 1300 });
    grid.result.current.gridRef.current = document.createElement('div');

    const beside = dockFrameProbe.frameOf({ pageMinWidth: 0 });
    const roomy = dockFrameProbe.frameOf({ pageMinWidth: 700 });
    const beyond = dockFrameProbe.frameOf({ pageMinWidth: 900 });

    expect(beside?.now.mode).toBe('push');
    expect(beside?.next.mode).toBe('push');
    expect(roomy?.now.boxes[0]?.width).toBe(beside?.now.boxes[0]?.width);
    expect(roomy?.next.boxes[0]?.width).toBeLessThan(beside?.next.boxes[0]?.width ?? 0);
    expect(beyond?.next.mode).toBe('push');
  });

  it('answers nothing before the dock is measured and after it unmounts', () => {
    const grid = mountFramed({ columnWidth: null });
    grid.result.current.gridRef.current = document.createElement('div');
    expect(dockFrameProbe.frameOf({ pageMinWidth: 0 })).toBeNull();

    grid.unmount();
    expect(dockFrameProbe.frameOf({ pageMinWidth: 0 })).toBeNull();
  });
});
