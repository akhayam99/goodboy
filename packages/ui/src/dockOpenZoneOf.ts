import type { DockDropZone, DockRect } from './dockDropZonesOf';
import type { DockLayout } from './dockLayoutAfterMove';

type Params = {
  readonly key: string;
  readonly dock: DockRect;
  readonly pane: DockRect | null;
  readonly layout: DockLayout;
};

export const dockOpenZoneOf = ({ key, dock, pane, layout }: Params): DockDropZone => ({
  id: `open:${key}`,
  target: { at: 'page' },
  paneKey: key,
  placement: 'merge',
  scope: 'dock',
  layer: 3,
  rect: dock,
  slot: pane ?? dock,
  label: 'Already open',
  layout: { columns: layout.columns, groups: layout.groups, bottom: layout.bottom },
  swap: null,
});
