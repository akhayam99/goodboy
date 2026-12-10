// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { dockPressOf, type DockPress } from '../dockPressOf';
import { dockPressZonesOf } from '../dockPressZonesOf';
import type { DockIntake } from '../dockIntake';

const RECTS: Readonly<Record<string, DOMRect>> = {
  terminal: new DOMRect(0, 0, 400, 600),
  browser: new DOMRect(412, 0, 400, 600),
  grid: new DOMRect(0, 0, 812, 600),
};

const paneOf = ({ key }: { readonly key: string }): HTMLElement => {
  const pane = document.createElement('div');
  pane.dataset.dockPane = key;
  pane.getBoundingClientRect = () => RECTS[key] ?? new DOMRect();
  return pane;
};

const gridOf = (): HTMLDivElement => {
  const grid = document.createElement('div');
  grid.getBoundingClientRect = () => RECTS.grid ?? new DOMRect();
  grid.append(paneOf({ key: 'terminal' }), paneOf({ key: 'browser' }));
  document.body.append(grid);
  return grid;
};

const intakeOf = ({ isOpen }: { readonly isOpen: boolean }): DockIntake => ({
  key: 'terminal',
  title: 'Terminal',
  isOpen,
  onDrop: () => undefined,
});

const pressOf = ({
  grid,
  intake,
}: {
  readonly grid: HTMLElement;
  readonly intake?: DockIntake;
}): DockPress =>
  dockPressOf({
    grid,
    key: 'terminal',
    unit: 'cell',
    groups: {},
    pointerId: null,
    x: 10,
    y: 10,
    isKeyboard: false,
    ...(intake !== undefined && { intake }),
  });

const paramsOf = ({
  grid,
  press,
}: {
  readonly grid: HTMLDivElement;
  readonly press: DockPress;
}) => ({
  root: grid,
  grid,
  press,
  columns: [['terminal'], ['browser']],
  groups: {},
  bottom: [],
  bottomHeight: null,
  boxes: [],
  canDrop: () => true,
  boxesOf: () => null,
});

describe('the drop zones a press opens', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('offers nothing and no dock box when there is no grid and no page foot', () => {
    const root = document.createElement('div');
    const press = pressOf({ grid: root });

    const result = dockPressZonesOf({ ...paramsOf({ grid: gridOf(), press }), root, grid: null });

    expect(result).toEqual({ zones: [], dock: null });
  });

  it('measures the dock box and offers zones around the panes', () => {
    const grid = gridOf();

    const result = dockPressZonesOf(paramsOf({ grid, press: pressOf({ grid }) }));

    expect(result.dock).toEqual({ x: 0, y: 0, width: 812, height: 600 });
    expect(result.zones.length).toBeGreaterThan(0);
    expect(result.zones.every((zone) => zone.scope !== 'foot')).toBe(true);
  });

  it('offers the one already open zone for an open intake', () => {
    const grid = gridOf();
    const press = pressOf({ grid, intake: intakeOf({ isOpen: true }) });

    const result = dockPressZonesOf(paramsOf({ grid, press }));

    expect(result.zones.map((zone) => zone.id)).toEqual(['open:terminal']);
    expect(result.zones[0]?.slot).toEqual({ x: 0, y: 0, width: 400, height: 600 });
  });

  it('drops a layout whose boxes do not change from the zones', () => {
    const grid = gridOf();
    const press = pressOf({ grid });
    const same = dockPressZonesOf({
      ...paramsOf({ grid, press }),
      boxes: [],
      boxesOf: () => [],
    });

    expect(same.zones.filter((zone) => zone.scope === 'dock')).toEqual([]);
  });
});
