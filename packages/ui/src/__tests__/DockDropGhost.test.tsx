// @vitest-environment happy-dom

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockDropGhost } from '../components/DockDropGhost';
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
  hoverId: null,
  names: { terminal: 'Terminal', browser: 'Browser', monitoring: 'Monitor', scripts: 'Scripts' },
  ghost: null,
  isSwap: false,
  position: null,
  status: 'Drop on a highlighted area, Esc to cancel.',
  ...params,
});

const shown = (view: DockDragView): DockDragStore => {
  const store = createDockDragStore();
  store.set({ view });
  render(<DockDropGhost store={store} />);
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
  it('hides the pointer chip while a landing is hovered', () => {
    const zone = ZONES.find((candidate) => candidate.placement === 'merge');
    shown(viewOf({ hoverId: zone?.id ?? null, x: 500, y: 300 }));

    expect(document.querySelector('[data-dock-chip]')).toBeNull();
  });

  it('puts the pointer chip 18px right and 34px below the pointer while no landing is hovered', () => {
    widen({ width: 1400 });
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(900);
    shown(viewOf({ x: 500, y: 300 }));

    const chip = document.querySelector<HTMLElement>('[data-dock-chip]');
    expect(chip?.style.left).toBe('518px');
    expect(chip?.style.top).toBe('334px');
    expect(chip?.textContent).toBe('Browser');
  });

  it('flips the pointer chip to the left near the right edge', () => {
    widen({ width: 1400 });
    shown(viewOf({ x: 1360, y: 300 }));

    expect(document.querySelector('[data-dock-chip]')?.className).toContain('-translate-x-full');
  });

  it('raises the pointer chip above the pointer near the bottom edge', () => {
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(700);
    widen({ width: 1400 });
    shown(viewOf({ x: 500, y: 690 }));

    const chip = document.querySelector<HTMLElement>('[data-dock-chip]');
    expect(chip?.style.top).toBe('656px');
    expect(chip?.className).toContain('-translate-y-full');
  });

  it('draws no scrim over the page', () => {
    shown(viewOf());

    expect(document.querySelector('[data-dock-dim]')).toBeNull();
  });

  it('draws the dock edges as quiet zones from the lift, labelled, with no blur', () => {
    shown(viewOf());

    const quiet = Array.from(document.querySelectorAll<HTMLElement>('[data-dock-quiet]'));
    expect(quiet.length).toBeGreaterThan(0);
    expect(quiet.map((node) => node.dataset.placement)).toEqual(
      expect.arrayContaining(['left', 'right']),
    );
    expect(quiet.every((node) => (node.textContent ?? '') !== '')).toBe(true);
    expect(document.querySelector('[class*="backdrop-blur"]')).toBeNull();
  });

  it('lights the hovered edge as the landing and stops drawing it as a quiet zone', () => {
    const edge = ZONES.find(
      (candidate) => candidate.scope === 'dock' && candidate.placement === 'right',
    );
    shown(
      viewOf({
        hoverId: edge?.id ?? null,
        status: 'Place right of the dock',
        ghost: { rect: { x: 900, y: 0, width: 300, height: 600 }, folds: [] },
      }),
    );

    expect(document.querySelectorAll('[data-dock-ghost]')).toHaveLength(1);
    expect(document.querySelector('[data-dock-quiet][data-placement="right"]')).toBeNull();
    expect(document.querySelector('[data-dock-quiet][data-placement="left"]')).not.toBeNull();
  });

  it('turns the pointer chip into a thumbnail with the sentence inside the landing', () => {
    const zone = ZONES.find((candidate) => candidate.placement === 'merge');
    shown(
      viewOf({
        hoverId: zone?.id ?? null,
        status: 'Merge into Terminal as a tab',
        ghost: { rect: { x: 0, y: 0, width: 400, height: 600 }, folds: [] },
      }),
    );

    const thumb = document.querySelector('[data-dock-ghost] [data-dock-thumb]');
    expect(thumb?.textContent).toContain('Browser');
    expect(thumb?.textContent).toContain('Merge into Terminal as a tab');
    expect(document.querySelector('[data-dock-chip]')).toBeNull();
  });

  it('shows no thumbnail while nothing is hovered', () => {
    shown(viewOf());

    expect(document.querySelector('[data-dock-thumb]')).toBeNull();
    expect(document.querySelector('[data-dock-chip]')).not.toBeNull();
  });

  it('draws one outline inside the landing slot and no fold chip when nothing folds', () => {
    shown(
      viewOf({
        hoverId: 'merge:terminal',
        ghost: { rect: { x: 0, y: 0, width: 400, height: 600 }, folds: [] },
      }),
    );

    const ghost = document.querySelector<HTMLElement>('[data-dock-ghost]');
    expect(document.querySelectorAll('[data-dock-ghost]')).toHaveLength(1);
    expect(ghost?.style.left).toBe('5px');
    expect(ghost?.style.width).toBe('390px');
    expect(document.querySelector('[data-dock-fold]')).toBeNull();
  });

  it('puts the fold chip inside the outline, bottom centre, only for the hovered target', () => {
    const view = viewOf({
      hoverId: 'merge:terminal',
      ghost: {
        rect: { x: 0, y: 0, width: 400, height: 500 },
        folds: [
          { key: 'monitoring', into: 'browser' },
          { key: 'scripts', into: 'browser' },
          { key: 'ask', into: 'browser' },
        ],
      },
    });
    const store = shown(view);

    const fold = document.querySelector<HTMLElement>('[data-dock-fold]');
    expect(fold?.textContent).toBe('Folds Monitor, Scripts +1 more into Browser');
    expect(fold?.style.left).toBe('200px');
    expect(fold?.style.top).toBe('483px');

    act(() => {
      store.set({ view: { ...view, hoverId: null, ghost: null } });
    });

    expect(document.querySelector('[data-dock-fold]')).toBeNull();
  });

  it('reads the live line off the store and clears it off target', () => {
    const store = shown(
      viewOf({ hoverId: 'merge:terminal', status: 'Merge into Terminal as a tab' }),
    );
    expect(document.querySelector('[data-dock-status]')?.textContent).toBe(
      'Merge into Terminal as a tab',
    );

    act(() => {
      store.set({ view: viewOf({ hoverId: null }) });
    });

    expect(document.querySelector('[data-dock-status]')?.textContent).toBe(
      'Drop on a highlighted area, Esc to cancel.',
    );
  });

  it('writes no label on any target', () => {
    shown(viewOf({ hoverId: 'merge:terminal' }));

    expect(document.querySelector('[data-dock-zone]')).toBeNull();
    expect(document.querySelector('[data-dock-zone-label]')).toBeNull();
  });

  it('draws nothing when no drag is running', () => {
    const store = createDockDragStore();
    render(<DockDropGhost store={store} />);

    expect(document.querySelector('[data-dock-drop]')).toBeNull();
  });
});
