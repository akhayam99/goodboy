// @vitest-environment happy-dom

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockDropGhost } from '../components/DockDropGhost';
import { DropLiveRegion } from '../dropRoom/DropLiveRegion';
import { createDockDragStore, type DockDragStore, type DockDragView } from '../dockDragStore';
import { dockDropZonesOf } from '../dockDropZonesOf';

const PANES = [
  { key: 'terminal', rect: { x: 0, y: 0, width: 400, height: 600 } },
  { key: 'browser', rect: { x: 412, y: 0, width: 400, height: 600 } },
  { key: 'monitoring', rect: { x: 824, y: 0, width: 388, height: 600 } },
];

const ZONES = dockDropZonesOf({
  dragKey: 'browser',
  unit: 'cell',
  columns: [['terminal'], ['browser'], ['monitoring']],
  groups: {},
  panes: PANES,
  dock: { x: 0, y: 0, width: 1212, height: 600 },
  canDrop: () => true,
});

type ViewParams = Partial<DockDragView>;

const viewOf = (params: ViewParams = {}): DockDragView => ({
  key: 'browser',
  title: 'Browser',
  x: 500,
  y: 300,
  zones: ZONES,
  panes: [],
  hoverId: null,
  names: { terminal: 'Terminal', browser: 'Browser', monitoring: 'Monitor', scripts: 'Scripts' },
  ghost: null,
  isSwap: false,
  isKeyboard: false,
  position: null,
  status: 'Drop on a highlighted area, Esc to cancel.',
  ...params,
});

const shown = (view: DockDragView): DockDragStore => {
  const store = createDockDragStore();
  store.set({ view });
  render(
    <>
      <DockDropGhost store={store} />
      <DropLiveRegion />
    </>,
  );
  return store;
};

const widen = ({ width }: { readonly width: number }): void => {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(width);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the drag overlay', () => {
  it('puts the chip at the pointer with the sentence under the title while a landing is hovered', () => {
    const zone = ZONES.find((candidate) => candidate.placement === 'merge');
    shown(
      viewOf({
        hoverId: zone?.id ?? null,
        status: 'Merge into Terminal as a tab',
        ghost: { rect: { x: 0, y: 0, width: 400, height: 600 } },
      }),
    );

    const chip = document.querySelector('[data-drop-chip]');
    expect(chip?.textContent).toContain('Browser');
    expect(chip?.textContent).toContain('Merge into Terminal as a tab');
    expect(document.querySelectorAll('[data-drop-chip]')).toHaveLength(1);
  });

  it('puts the pointer chip 12px right and 16px below the pointer with no sentence off target', () => {
    widen({ width: 1400 });
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(900);
    shown(viewOf({ x: 500, y: 300 }));

    const chip = document.querySelector<HTMLElement>('[data-drop-chip]');
    expect(chip?.style.left).toBe('512px');
    expect(chip?.style.top).toBe('316px');
    expect(chip?.textContent).toBe('Browser');
  });

  it('flips the pointer chip to the left near the right edge', () => {
    widen({ width: 1400 });
    shown(viewOf({ x: 1360, y: 300 }));

    expect(document.querySelector('[data-drop-chip]')?.className).toContain('-translate-x-full');
  });

  it('raises the pointer chip above the pointer near the bottom edge', () => {
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(700);
    widen({ width: 1400 });
    shown(viewOf({ x: 500, y: 690 }));

    const chip = document.querySelector<HTMLElement>('[data-drop-chip]');
    expect(chip?.style.top).toBe('674px');
    expect(chip?.className).toContain('-translate-y-full');
  });

  it('draws no scrim over the page', () => {
    shown(viewOf());

    expect(document.querySelector('[data-dock-dim]')).toBeNull();
  });

  it('draws the bars of the panel under the pointer as quiet bars, with no words and no blur', () => {
    shown(viewOf({ x: 200, y: 300, panes: PANES }));

    const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-drop-mark="edge"]'));
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every((node) => (node.textContent ?? '') === '')).toBe(true);
    expect(bars.every((node) => node.dataset.armed === undefined)).toBe(true);
    expect(document.querySelector('[class*="backdrop-blur"]')).toBeNull();
    expect(document.querySelector('[data-drop-slot]')).toBeNull();
  });

  it('arms the hovered edge, then shows the landing at the exact rect in its place', () => {
    const edge = ZONES.find(
      (candidate) => candidate.scope === 'dock' && candidate.placement === 'right',
    );
    shown(
      viewOf({
        hoverId: edge?.id ?? null,
        status: 'Place right of the dock',
        ghost: { rect: { x: 900, y: 0, width: 300, height: 600 } },
      }),
    );

    const landing = document.querySelector<HTMLElement>('[data-drop-mark="landing"]');
    expect(document.querySelectorAll('[data-drop-mark="landing"]')).toHaveLength(1);
    expect(landing?.style.left).toBe('900px');
    expect(landing?.style.width).toBe('300px');
    expect(document.querySelectorAll('[data-drop-mark="edge"][data-armed]')).toHaveLength(0);
  });

  it('keeps the armed bar while the landing is not known yet', () => {
    const edge = ZONES.find(
      (candidate) => candidate.scope === 'dock' && candidate.placement === 'right',
    );
    shown(viewOf({ hoverId: edge?.id ?? null, status: 'Place right of the dock' }));

    expect(document.querySelectorAll('[data-drop-mark="edge"][data-armed]')).toHaveLength(1);
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
  });

  it('marks a tab join with the insert line in the washed head of the target, not a landing', () => {
    shown(
      viewOf({
        hoverId: 'merge:terminal',
        ghost: { rect: { x: 0, y: 0, width: 400, height: 600 } },
      }),
    );

    const wash = document.querySelector<HTMLElement>('[data-drop-mark="wash"]');
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
    expect(document.querySelector('[data-drop-mark="insert"]')).not.toBeNull();
    expect(wash?.style.width).toBe('400px');
    expect(wash?.style.height).toBe('40px');
    expect(document.querySelector('[data-dock-fold]')).toBeNull();
  });

  it('marks an Option swap as a replace inside the target', () => {
    shown(
      viewOf({
        hoverId: 'merge:terminal',
        isSwap: true,
        ghost: { rect: { x: 0, y: 0, width: 400, height: 600 } },
      }),
    );

    const replace = document.querySelector<HTMLElement>('[data-drop-mark="replace"]');
    expect(replace?.style.left).toBe('4px');
    expect(replace?.style.width).toBe('392px');
  });

  it('carries the fold line inside the one chip sentence, only for the hovered target', () => {
    const view = viewOf({
      hoverId: 'merge:terminal',
      status: 'Merge into Terminal as a tab. Folds Monitor, Scripts +1 more into Browser',
      ghost: {
        rect: { x: 0, y: 0, width: 400, height: 500 },
      },
    });
    const store = shown(view);

    expect(document.querySelector('[data-drop-chip]')?.textContent).toContain(
      'Folds Monitor, Scripts +1 more into Browser',
    );
    expect(document.querySelector('[data-dock-fold]')).toBeNull();

    act(() => {
      store.set({ view: { ...view, hoverId: null, ghost: null } });
    });

    expect(document.querySelector('[data-drop-chip]')?.textContent).toBe('Browser');
  });

  it('reads the live line off the store and clears it off target', () => {
    const store = shown(
      viewOf({ hoverId: 'merge:terminal', status: 'Merge into Terminal as a tab' }),
    );
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe(
      'Merge into Terminal as a tab',
    );

    act(() => {
      store.set({ view: viewOf({ hoverId: null }) });
    });

    expect(document.querySelector('[data-drop-live]')?.textContent).toBe(
      'Drop on a highlighted area, Esc to cancel.',
    );
  });

  it('writes no label on any target', () => {
    shown(viewOf({ hoverId: 'merge:terminal' }));

    expect(document.querySelector('[data-dock-zone]')).toBeNull();
    expect(document.querySelector('[data-dock-zone-label]')).toBeNull();
  });

  it('draws one bottom bar when the right edge lands where the last panel bottom lands', () => {
    const zones = dockDropZonesOf({
      dragKey: 'browser',
      unit: 'cell',
      columns: [['terminal'], ['browser'], ['monitoring']],
      groups: {},
      panes: PANES,
      dock: { x: 0, y: 0, width: 1212, height: 600 },
      canDrop: ({ columns }) => columns.at(-1)?.[0] === 'monitoring',
    });
    shown(viewOf({ zones, x: 1000, y: 560, panes: PANES }));

    const below = zones.filter((zone) => zone.placement === 'below' && zone.rect.x >= 824);
    expect(below).toHaveLength(2);
    const bars = Array.from(
      document.querySelectorAll<HTMLElement>('[data-drop-mark="edge"]'),
    ).filter(
      (bar) => Number.parseFloat(bar.style.top) > 500 && Number.parseFloat(bar.style.left) >= 824,
    );
    expect(bars).toHaveLength(1);
  });

  it('draws no bar far from the pointer when many are live', () => {
    shown(viewOf({ x: 5000, y: 5000 }));

    expect(document.querySelectorAll('[data-drop-mark="edge"]')).toHaveLength(0);
  });

  it('draws every bar from a keyboard lift, where the list is the map', () => {
    shown(viewOf({ x: 5000, y: 5000, isKeyboard: true }));

    expect(document.querySelectorAll('[data-drop-mark="edge"]').length).toBeGreaterThan(3);
  });

  it('draws all the bars from the lift when three or fewer are live', () => {
    const zones = ZONES.filter((zone) => zone.scope === 'dock');
    shown(viewOf({ zones, x: 5000, y: 5000 }));

    expect(document.querySelectorAll('[data-drop-mark="edge"]')).toHaveLength(zones.length);
  });

  it('draws nothing when no drag is running', () => {
    const store = createDockDragStore();
    render(<DockDropGhost store={store} />);

    expect(document.querySelector('[data-dock-drop]')).toBeNull();
  });

  it('draws every bar as a thin line, never a card', () => {
    shown(viewOf());

    const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-drop-mark="edge"]'));
    expect(
      bars.every(
        (node) =>
          Math.min(Number.parseFloat(node.style.width), Number.parseFloat(node.style.height)) <= 3,
      ),
    ).toBe(true);
  });

  it('opens room for the landing and puts the panel back when the drag ends', () => {
    const host = document.createElement('div');
    host.setAttribute('data-dock-pane', 'monitoring');
    host.style.width = '388px';
    host.style.height = '600px';
    document.body.append(host);
    const store = shown(
      viewOf({
        hoverId: 'dock-right',
        panes: PANES,
        ghost: {
          rect: { x: 1012, y: 0, width: 200, height: 600 },
          places: [{ key: 'monitoring', rect: { x: 824, y: 0, width: 188, height: 600 } }],
        },
      }),
    );

    expect(host.style.width).toBe('188px');
    expect(host.style.transform).toBe('translate(0px, 0px)');

    act(() => {
      store.set({ view: null });
    });

    expect(host.style.width).toBe('388px');
    expect(host.style.transform).toBe('');
    host.remove();
  });
});
