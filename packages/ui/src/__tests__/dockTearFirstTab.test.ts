import { describe, expect, it } from 'vitest';
import { dockDropZonesOf, type DockRect } from '../dockDropZonesOf';
import type { DockGroups } from '../dockLayoutAfterMove';

const DOCK: DockRect = { x: 0, y: 0, width: 812, height: 600 };

const PANES = [
  { key: 'terminal', rect: { x: 0, y: 0, width: 400, height: 600 } },
  { key: 'monitoring', rect: { x: 412, y: 0, width: 400, height: 600 } },
];

const GROUPS: DockGroups = { terminal: ['terminal', 'browser'] };

type ZonesParams = {
  readonly dragKey: string;
};

const zonesOf = ({ dragKey }: ZonesParams) =>
  dockDropZonesOf({
    dragKey,
    unit: 'panel',
    columns: [['terminal'], ['monitoring']],
    groups: GROUPS,
    panes: PANES,
    dock: DOCK,
    canDrop: () => true,
  });

describe('tearing a segment out of a merged panel', () => {
  it.each(['terminal', 'browser'])('offers Place above and below on the cell for %s', (key) => {
    const ids = zonesOf({ dragKey: key }).map((zone) => zone.id);

    expect(ids).toContain('above:terminal');
    expect(ids).toContain('below:terminal');
  });

  it.each(['terminal', 'browser'])('offers a merge into another cell for %s', (key) => {
    expect(zonesOf({ dragKey: key }).map((zone) => zone.id)).toContain('merge:monitoring');
  });

  it.each(['terminal', 'browser'])(
    'offers Place left, the edge of its own column, for %s',
    (key) => {
      const zone = zonesOf({ dragKey: key }).find((candidate) => candidate.id === 'dock-left');

      expect(zone?.layout.columns[0]).toEqual([key === 'terminal' ? 'terminal' : 'browser']);
    },
  );

  it('keeps the second segment as the remaining panel when the first is torn out', () => {
    const zone = zonesOf({ dragKey: 'terminal' }).find(
      (candidate) => candidate.id === 'dock-right',
    );

    expect(zone?.layout.columns.flat().sort()).toEqual(['browser', 'monitoring', 'terminal']);
    expect(zone?.layout.groups).toEqual({});
  });
});
