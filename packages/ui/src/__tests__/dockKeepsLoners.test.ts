import { describe, expect, it } from 'vitest';
import { dockDropZonesOf } from '../dockDropZonesOf';
import { dockKeepsLoners } from '../dockKeepsLoners';

const LONERS = new Set(['terminal:2']);

describe('a cell that cannot share a place', () => {
  it('refuses a tab group or the bottom strip that holds it', () => {
    expect(dockKeepsLoners({ layout: { groups: {} }, loners: LONERS })).toBe(true);
    expect(
      dockKeepsLoners({
        layout: { groups: { browser: ['browser', 'terminal:2'] } },
        loners: LONERS,
      }),
    ).toBe(false);
    expect(
      dockKeepsLoners({ layout: { groups: {}, bottom: ['terminal:2'] }, loners: LONERS }),
    ).toBe(false);
    expect(
      dockKeepsLoners({ layout: { groups: { browser: ['browser', 'ask'] } }, loners: LONERS }),
    ).toBe(true);
  });

  it('draws no merge target on it, so every drawn target can commit', () => {
    const zones = dockDropZonesOf({
      dragKey: 'browser',
      unit: 'panel',
      columns: [['browser'], ['terminal', 'terminal:2']],
      groups: {},
      panes: [
        { key: 'browser', rect: { x: 0, y: 0, width: 400, height: 800 } },
        { key: 'terminal', rect: { x: 408, y: 0, width: 400, height: 396 } },
        { key: 'terminal:2', rect: { x: 408, y: 404, width: 400, height: 396 } },
      ],
      dock: { x: 0, y: 0, width: 808, height: 800 },
      canDrop: (layout) => dockKeepsLoners({ layout, loners: LONERS }),
    });

    expect(zones.map((zone) => zone.id)).toContain('merge:terminal');
    expect(zones.map((zone) => zone.id)).not.toContain('merge:terminal:2');
  });
});
