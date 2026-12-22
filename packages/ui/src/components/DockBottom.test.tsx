// @vitest-environment happy-dom

import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DockDragStore, DockDragView } from '../dockDragStore';
import type { DockGridSpec } from '../dockGridSpec';
import type { DockDropZone, DockZoneShared } from '../dockDropZonesOf';
import { dockFootBandOf, dockFootLandingOf, dockFootZonesOf } from '../dockFootZonesOf';
import type { DockFoot } from '../dockFootZonesOf';
import { SHELL_GUTTER_PX } from '../frameGeometry';
import { useDockMoves } from '../useDockMoves';
import { DockBottom } from './DockBottom';

const FRAMES = [
  { room: 900, height: 280 },
  { room: 700, height: 280 },
  { room: 500, height: 400 },
  { room: 420, height: 280 },
  { room: 1200, height: 320 },
];

const shared: DockZoneShared = {
  dragKey: 'terminal',
  unit: 'panel',
  columns: [['terminal']],
  groups: {},
  bottom: [],
  canDrop: () => true,
};

type PageParams = {
  readonly room: number;
};

type FootParams = PageParams & {
  readonly height: number;
  readonly stageCells: number;
};

type ViewParams = {
  readonly zones: ReadonlyArray<DockDropZone>;
};

type MountParams = PageParams & {
  readonly height: number;
};

const pageOf = ({ room }: PageParams) => ({ x: 0, y: 0, width: 1000, height: room });

const footOf = ({ room, height, stageCells }: FootParams): DockFoot => ({
  page: pageOf({ room }),
  region: null,
  cells: [],
  height,
  stageCells,
});

const viewOf = ({ zones }: ViewParams): DockDragView => ({
  key: 'terminal',
  title: 'Terminal',
  x: 10,
  y: 10,
  zones,
  panes: [],
  hoverId: zones[0]?.id ?? null,
  names: {},
  ghost: null,
  isSwap: false,
  isKeyboard: false,
  position: null,
  status: '',
});

type HarnessProps = {
  readonly root: HTMLElement;
  readonly height: number;
  readonly stores: DockDragStore[];
};

const Harness = ({ root, height, stores }: HarnessProps) => {
  const rootRef = useRef<HTMLElement | null>(root);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const spec: DockGridSpec = {
    columns: [[{ key: 'terminal', sizing: 'side' }]],
    focus: 'terminal',
    onFocus: () => undefined,
    onMove: () => undefined,
  };
  const moves = useDockMoves({
    rootRef,
    gridRef,
    spec,
    boxes: [],
    canDrop: () => true,
    boxesOf: () => null,
  });
  stores[0] = moves.drag.store;
  return (
    <DockBottom
      spec={{ cells: [], height }}
      cell={null}
      moves={moves}
      rootRef={rootRef}
      focus="terminal"
      onFocus={() => undefined}
      isParked={false}
      coveringKey={null}
    />
  );
};

const observers: Array<() => void> = [];

describe('the foot preview cell', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    observers.length = 0;
  });

  const mountAt = ({ room, height }: MountParams) => {
    const root = document.createElement('div');
    root.getBoundingClientRect = () => new DOMRect(0, 0, 1000, room);
    document.body.append(root);
    const stores: DockDragStore[] = [];
    const result = render(<Harness root={root} height={height} stores={stores} />);
    act(() => observers.forEach((notify) => notify()));
    const store = stores[0];
    if (store === undefined) {
      throw new Error('store missing');
    }
    return { store, result };
  };

  it('opens a cell whose height equals the landing of the foot zone in every frame', () => {
    FRAMES.forEach(({ room, height }) => {
      const { store, result } = mountAt({ room, height });
      const foot = footOf({ room, height, stageCells: 1 });
      const zones = dockFootZonesOf({ shared, foot, hasDock: true });
      const zone = zones.find((candidate) => candidate.scope === 'foot');
      expect(zone).toBeDefined();
      act(() => store.set({ view: viewOf({ zones: zone === undefined ? [] : [zone] }) }));
      const wrap = result.container.querySelector<HTMLElement>('[data-dock-foot]');
      const landing = dockFootLandingOf({ foot });
      expect(parseFloat(wrap?.style.height ?? '0') - SHELL_GUTTER_PX).toBe(landing.height);
      expect(zone?.slot?.height).toBe(landing.height);
      result.unmount();
    });
  });

  it('draws the landing as the cell itself and no dashed ghost', () => {
    const { store, result } = mountAt({ room: 800, height: 280 });
    const zone = dockFootZonesOf({
      shared,
      foot: footOf({ room: 800, height: 280, stageCells: 1 }),
      hasDock: true,
    })[0];
    act(() => store.set({ view: viewOf({ zones: zone === undefined ? [] : [zone] }) }));
    const cell = result.container.querySelector('[data-dock-foot-ghost]');
    expect(cell?.className).toContain('border-focus-ring');
    expect(cell?.className).not.toContain('drop-landing');
    expect(cell?.className).not.toContain('border-dashed');
  });

  it('opens the room without an empty frame when the lifted pane has a body of its own', () => {
    const { store, result } = mountAt({ room: 800, height: 280 });
    const foot = footOf({ room: 800, height: 280, stageCells: 1 });
    const zone = dockFootZonesOf({ shared, foot, hasDock: true })[0];
    act(() =>
      store.set({
        view: {
          ...viewOf({ zones: zone === undefined ? [] : [zone] }),
          ghost: { rect: zone?.slot ?? null, hasBody: true },
        },
      }),
    );
    const room = result.container.querySelector('[data-dock-foot-ghost]');
    const wrap = result.container.querySelector<HTMLElement>('[data-dock-foot]');
    expect(room).not.toBeNull();
    expect(room?.className).not.toContain('border');
    expect(room?.className).not.toContain('bg-drawer');
    expect(parseFloat(wrap?.style.height ?? '0') - SHELL_GUTTER_PX).toBe(zone?.slot?.height);
  });

  it('keeps the band at 30 percent of the page with one stage cell and a 32 px strip with two', () => {
    const one = dockFootBandOf({ foot: footOf({ room: 900, height: 280, stageCells: 1 }) });
    const two = dockFootBandOf({ foot: footOf({ room: 900, height: 280, stageCells: 2 }) });
    expect(one.height).toBe(270);
    expect(two.height).toBe(32);
    expect(two.y + two.height).toBe(900);
  });
});
