import { describe, expect, it } from 'vitest';
import { dockStatusOf, DOCK_IDLE_STATUS } from '../dockStatusOf';
import type { DockDropZone } from '../dockDropZonesOf';

const NAMES = { terminal: 'Terminal', browser: 'Browser' } as const;

const RECT = { x: 0, y: 0, width: 10, height: 10 } as const;

type ZoneParams = Partial<DockDropZone>;

const zoneOf = ({ ...patch }: ZoneParams): DockDropZone => ({
  id: 'zone',
  target: { at: 'bottom', index: 0 },
  paneKey: null,
  placement: 'below',
  scope: 'panel',
  layer: 1,
  rect: RECT,
  slot: null,
  label: 'Place below',
  layout: { columns: [], groups: {}, bottom: undefined },
  swap: null,
  ...patch,
});

describe('the sentence of a dock target', () => {
  it('says how to drop when no target is armed', () => {
    expect(dockStatusOf({ zone: null, names: NAMES, isSwap: false, position: null })).toBe(
      DOCK_IDLE_STATUS,
    );
  });

  it('names the pane a place is next to', () => {
    const zone = zoneOf({ paneKey: 'browser', placement: 'below', label: 'Place below' });

    expect(dockStatusOf({ zone, names: NAMES, isSwap: false, position: null })).toBe(
      'Place below Browser',
    );
  });

  it('says a merge joins the pane as a tab, and a swap swaps', () => {
    const zone = zoneOf({ paneKey: 'terminal', placement: 'merge', label: 'Merge' });

    expect(dockStatusOf({ zone, names: NAMES, isSwap: false, position: null })).toBe(
      'Merge into Terminal as a tab',
    );
    expect(dockStatusOf({ zone, names: NAMES, isSwap: true, position: null })).toBe(
      'Swap with Terminal',
    );
  });

  it('says the foot is under the whole page', () => {
    const zone = zoneOf({ scope: 'foot', placement: 'bottom', target: { at: 'bottom', index: 0 } });

    expect(dockStatusOf({ zone, names: NAMES, isSwap: false, position: null })).toBe(
      'Under the whole page',
    );
  });

  it('counts the place in the list it comes from', () => {
    const zone = zoneOf({ paneKey: 'browser', placement: 'below' });

    expect(
      dockStatusOf({ zone, names: NAMES, isSwap: false, position: { index: 2, total: 4 } }),
    ).toBe('Place below Browser, 2 of 4');
  });
});
